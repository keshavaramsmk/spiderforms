# SpiderForms: Application & Approval Portal
 
SpiderForms is a web portal where college offices publish application forms and students apply to them. Each application moves through one or more approval stages, and every decision is recorded. It is built with the MERN stack (MongoDB, Express, React, Node.js) in plain JavaScript.
 
## 1. Project overview
 
Three kinds of users:
 
| Role | What they can do |
|---|---|
| **Admin** | Creates and manages office accounts, resets office passwords, sees analytics for the whole system. |
| **Office** | Creates forms (fields, file uploads, audience filters, approval route), reviews applications, approves / rejects / requests a correction, sees analytics for their own forms. |
| **Student** | Signs up, sees the forms meant for their department and year, applies, tracks progress, fixes and resubmits when an office asks for a correction, sees full application history. |
 
### Feature summary by level
 
**Level 1: core portal**
- Login for students, offices and admin, with role-based access.
- Admin creates and manages office accounts.
- Forms with text, long text, number, date, dropdown and file fields.
- Audience filters by department and year (NIT Trichy B.Tech: 9 branches, years 1 to 4).
- Direct processing (one office) or multi-stage verification (several offices in order).
- Approve, reject, or request correction at each stage. Previous stages' decisions and remarks stay attached to the application.
- Student dashboard and application history with a progress stepper.
 
**Level 2: security, analytics, deployment**
- Encrypted file storage (AES-256-GCM). Encryption keys are kept separately from the files. Uploads are validated and restricted.
- Analytics dashboard with charts built from real data.
- Docker and Docker Compose with environment variables, persistent data and uploads, and setup instructions (this file).
 
**Level 3: conditional workflows**
- A form can use a routing graph instead of a fixed list. Example: a first-year Hostel form goes through the student's own department office first, while students of other years go straight to the Hostel office.
 
## 2. Technologies used
 
| Area | Technology |
|---|---|
| Frontend | React (Vite), React Router, Context API (no Redux), Tailwind CSS v4, Axios, Recharts |
| Backend | Node.js, Express 5, Mongoose |
| Database | MongoDB 7 |
| Authentication | JSON Web Tokens (JWT), bcryptjs password hashing |
| File handling | Multer (memory storage), Node `crypto` (AES-256-GCM) |
| Security | Helmet, express-rate-limit, CORS |
| Deployment | Docker, Docker Compose, nginx |
 
## 3. Application architecture and workflow
 
```
Browser  ──>  nginx (client container, port 8080)
                 ├── serves the React build
                 └── /api/*  ──>  Express server (port 5000, internal only)
                                     ├── MongoDB (internal only, volume: mongo-data)
                                     └── encrypted files (volume: uploads)
```
 
Only the client port (8080) is exposed. The server and the database are reachable only inside the Docker network.
 
### How an application moves
 
1. An office creates a form and picks the approval route (one office, several offices, or a conditional graph). Once issued, a form cannot be edited.
2. A student who matches the audience filters applies. At that moment the route is resolved for that student and copied into the application as a list of stages (a snapshot). Later changes to offices cannot alter an application already in progress.
3. The application waits at stage 1. The office there decides:
   - **Approve**: it moves to the next stage, or becomes `completed` after the last one.
   - **Reject**: final, the application ends as `rejected`.
   - **Request correction**: it returns to the student, who edits and resubmits. It comes back to the **same** stage.
4. Every action is written to the application's history with the office name, remark and time. Each office can see the earlier stages' decisions.
 
### Conditional routing (Level 3)
 
A route is a small graph of edges `{ from, to, when }`:
- `from` is the start, the student's department office, or a specific office.
- `when` tests the student's `year` or `department`. An edge with no condition is the "otherwise" path.
- Special node `dept` means the office whose name equals the student's department.
 
The graph is validated when the form is created (every node needs an "otherwise" edge, no cycles, no dead ends, everything reachable, the issuing office is last). It is resolved once at submit time into the normal linear stage list, so the rest of the app works the same for simple and conditional forms.
 
### Project structure
 
```
spiderforms/
  docker-compose.yml
  .env.example
  server/
    server.js, app.js
    config/        constants (roles, departments, years, field types)
    models/        User, Form, Application
    routes/        auth, admin, forms, applications, analytics
    middleware/    auth (JWT + roles), rate limits, error handler
    utils/         crypto, storage, submission, workflowGraph, seedAdmin
  client/
    nginx.conf
    src/           pages, components, context (AuthContext), lib, api.js
```
 
## 4. Setup and execution
 
### Option A: Docker (recommended)
 
**You need:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running, and [Node.js](https://nodejs.org/) (only used once, to generate two random values).
 
1. Clone the repository and open a terminal in its main folder (the one containing `docker-compose.yml`).
 
2. Create your environment file:
   ```bash
   cp .env.example .env
   ```
   (On Windows Command Prompt use `copy .env.example .env`.)
 
3. Generate a JWT secret and paste it into `.env` after `JWT_SECRET=`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Also set `ADMIN_PASSWORD=` to a password of your choice. Use no spaces, quotes, `$` or `#` in values.
 
4. Create the file-encryption key (once):
   ```bash
   node -e "const fs=require('fs');fs.mkdirSync('secrets',{recursive:true});fs.writeFileSync('secrets/file_encryption_key.txt',require('crypto').randomBytes(32).toString('hex'))"
   ```
   Do not run this again later: a new key would make already-encrypted files unreadable.
 
5. Start everything:
   ```bash
   docker compose up --build
   ```
   The first build takes a few minutes. Wait for `Server running on http://localhost:5000` in the logs.
 
6. Open **http://localhost:8080** and log in with `ADMIN_ID` (default `admin`) and the `ADMIN_PASSWORD` you set.
 
Useful commands:
```bash
docker compose up -d --build   # run in the background
docker compose ps              # check status (mongo and server should be "healthy")
docker compose logs server     # server logs
docker compose down            # stop (data is kept)
docker compose down -v         # stop and DELETE all data and uploads
```
 
### Option B: Run locally without Docker
 
Needs Node.js 20+ and a MongoDB (local install or MongoDB Atlas).
 
```bash
# terminal 1: server
cd server
npm install
# create server/.env (see the table below)
npm run dev
 
# terminal 2: client
cd client
npm install
npm run dev
```
Open http://localhost:5173. The Vite dev server proxies `/api` to the server on port 5000.
 
### Quick demo walkthrough
 
1. Log in as admin. Open **Offices** and create two offices (for example `Hostel Office` and `Computer Science and Engineering`).
2. Log out, log in as the Hostel office, and open **My Forms** to create a form. Add fields (include a file field), choose the audience, and pick a route (direct, multi-stage, or conditional).
3. Log out, open **Sign up**, and create a student (choose department and year).
4. As the student, open **Available Forms**, fill the form, and submit.
5. As the office, open **Pending**, open the application, and approve, reject, or request a correction.
6. Back as the student, check the progress stepper and history. Admin and offices can open **Analytics**.
 
## 5. Environment variables and configuration
 
| Variable | Used by | Meaning |
|---|---|---|
| `JWT_SECRET` | server | Secret that signs login tokens. At least 16 characters (use 32 or more). Required. |
| `ADMIN_ID` | server | Login ID of the first admin, created only if no admin exists. Default `admin`. |
| `ADMIN_PASSWORD` | server | Password of that first admin. Used only on first start. |
| `MONGO_URI` | server | MongoDB connection string. Set automatically by Docker Compose. Required for local runs. |
| `CLIENT_URL` | server | Allowed browser origin (CORS). Docker: `http://localhost:8080`. Local: `http://localhost:5173`. |
| `FILE_ENCRYPTION_KEY` | server | 64 hex characters (the master key), for local runs. |
| `FILE_ENCRYPTION_KEY_FILE` | server | Path to a file holding the key. Used by Docker (a Docker secret). |
| `TRUST_PROXY` | server | Set to `1` behind a reverse proxy (Docker sets it) so rate limiting sees real client IPs. |
| `PORT` | server | Server port. Default 5000. |
 
Docker Compose reads `JWT_SECRET`, `ADMIN_ID` and `ADMIN_PASSWORD` from the `.env` file in the main folder, and reads the encryption key from `secrets/file_encryption_key.txt`.
 
**No secrets are committed to this repository.** `.env` and `secrets/` are git-ignored. `.env.example` contains placeholders only.
 
## 6. Design decisions
 
- **JWT carries only the user id.** On every request the user is loaded from the database, so deleted users and changed roles take effect immediately. A password change invalidates older tokens.
- **Ownership checks everywhere.** Every office query is filtered by the office's own id. Resources that belong to someone else return `404` (not `403`) so their existence is not revealed.
- **Forms are immutable once issued,** and the route is copied into each application (snapshot), so history never changes underneath a running application.
- **Conditional routes are resolved at submit time** into the same linear stage list used by simple forms, so approval logic, analytics and history needed no changes for Level 3.
- **Envelope encryption for files.** Each file is encrypted with its own random key (AES-256-GCM). That per-file key is itself encrypted with a master key kept outside the database and outside the upload folder (a Docker secret). Stored names are random `.enc` names, and files are served only through an access-checked route with `Cache-Control: no-store`.
- **Atomic updates** (`findOneAndUpdate` with the expected status and stage) so two offices clicking at once cannot both act on the same stage.
- **Docker:** nginx serves the React build and proxies `/api`, so the browser talks to one origin and the server and database are not exposed.
 
### Assumptions
- Only NIT Trichy B.Tech students (9 branches, years 1 to 4) are modelled.
- A student's department can be matched to an office by name (used by the `dept` node in conditional routes).
- Offices are created by the admin; students sign up themselves.
 
## 7. Edge cases handled
 
- One active application per student per form (enforced by a database unique index, not just code).
- Double-click and double-submit protection on decisions (atomic stage check).
- Applying to a closed form, or to a form outside your department or year, is refused.
- An office cannot read or act on other offices' forms or applications.
- Admin cannot delete an office that still has open applications waiting on it. Deleting or disabling an office closes its forms.
- File uploads: allowed extensions only, MIME type and magic-byte check, 5 MB limit, required-file checks, files removed if the request fails.
- Correction requests return to the same stage; resubmissions are recorded in history with what changed.
- Invalid or expired tokens, and tokens issued before a password change, are rejected (`401`).
- Login, signup and general API rate limits; JSON body size limit; security headers (Helmet).
- Startup checks: the server refuses to start with a missing or too-short `JWT_SECRET`, or a missing or malformed encryption key.
- Workflow graphs are validated: no cycles, no dead ends, every node reachable, an "otherwise" path always present.
- Dates and charts use the `Asia/Kolkata` day boundary.
 
## 8. Known limitations
 
- No "forgot password" flow for students; offices' passwords are reset by the admin.
- Lists are capped at 200 rows (no pagination yet).
- Forms cannot be edited after they are issued (create a new one instead).
- File type check relies on the browser-reported type plus magic bytes; there is no antivirus scan.
- No master-key rotation: changing the key makes existing files unreadable.
- Average processing time includes time spent waiting for student corrections.
- Applications completed before `completedAt` was added have no completion time.
- Conditional routes support a single condition (year or department) per edge, and there is no graph drawing in the UI.
- No email or push notifications.
 
## 9. Screenshots
 
Screenshots and a short demo recording are in the `docs/` folder (or linked here).
 
<!-- add images, for example: ![Student dashboard](docs/student-dashboard.png) -->