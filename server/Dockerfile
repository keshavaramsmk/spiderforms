FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

# Install packages first. Docker reuses this step until package.json changes, so rebuilds are fast.
COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

# The folder for encrypted uploads must be writable by the non-root user below
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads

USER node
EXPOSE 5000
CMD ["node", "server.js"]