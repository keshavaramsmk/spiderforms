import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg, openFile } from '../api';
import { useAuth } from '../context/AuthContext';
import FormRenderer from '../components/FormRenderer';
import HistoryList from '../components/HistoryList';
import Stepper from '../components/Stepper';
import { Alert, Button, Card, Field, StatusBadge, inputClass } from '../components/ui';
import { fmtShort } from '../lib/format';
import { buildSteps } from '../lib/steps';

export default function ApplicationDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const isStudent = user.role === 'student';

  const [app, setApp] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [remark, setRemark] = useState('');
  const [editing, setEditing] = useState(false);

  const load = useCallback(
    () => api.get(`/applications/${id}`).then((res) => setApp(res.data)).catch((err) => setError(errMsg(err))),
    [id]
  );
  useEffect(() => { load(); }, [load]);

  const backTo = isStudent ? '/applications' : '/office/pending';
  if (!app) {
    return (
      <div className="space-y-4">
        <Alert>{error}</Alert>
        {error ? <Link to={backTo} className="text-sm underline">← Back</Link> : <p className="text-gray-500">Loading…</p>}
      </div>
    );
  }

  const last = app.history[app.history.length - 1];
  const issuer = app.stages[app.stages.length - 1].name;
  const view = (file) => openFile(app._id, file).catch((err) => setError(errMsg(err)));

  // ---- office decision
  const decide = async (action) => {
    if (action !== 'approve' && !remark.trim()) return setError('Add a comment so the student knows why.');
    if (action === 'reject' && !window.confirm('Rejecting ends this application. The student would have to apply again. Continue?')) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.post(`/applications/${id}/action`, { action, remark });
      setRemark('');
      setNotice('Your decision was recorded.');
    } catch (err) {
      setError(errMsg(err));
    }
    await load(); // always refresh, so we show the real current state (even after a 409)
    setBusy(false);
  };

  
  const resubmit = async (data) => {
    setBusy(true);
    setError('');
    try {
      await api.put(`/applications/${id}/resubmit`, data);
      setEditing(false);
      setNotice('Resubmitted. It is back with the office for review.');
    } catch (err) {
      setError(errMsg(err));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    await load();
    setBusy(false);
  };

  const textFields = app.form.fields.filter((f) => f.type !== 'file');
  const fileFields = app.form.fields.filter((f) => f.type === 'file');
  const valueOf = (f) => app.answers[f.key] || <span className="text-gray-400">Not provided</span>;
  const row = (label, value) => (
    <div key={label} className="grid gap-1 sm:grid-cols-[170px_1fr]">
      <dt className="text-gray-500">{label}</dt>
      <dd className="break-words whitespace-pre-wrap">{value}</dd>
    </div>
  );

  
  if (isStudent) {
    const banner = {
      correction: { box: 'border-amber-200 bg-amber-50 text-amber-900', title: `${last.byName} requested a correction` },
      rejected: { box: 'border-red-200 bg-red-50 text-red-900', title: `${last.byName} rejected this application` },
      completed: { box: 'border-green-200 bg-green-50 text-green-900', title: 'Your application is approved' },
    }[app.status];

    return (
      <div className="space-y-4">
        <Link to={backTo} className="text-sm text-gray-500 hover:text-gray-900">← My Applications</Link>

        <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="text-xl font-semibold">{app.form.title}</h2>
            <p className="text-gray-500">Issued by {issuer} · Submitted {fmtShort(app.createdAt)}</p>
          </div>
          <StatusBadge status={app.status} />
        </Card>

        <Card className="p-5">
          <h3 className="font-semibold">Progress</h3>
          <Stepper steps={buildSteps(app)} />
        </Card>

        <Alert>{error}</Alert>
        <Alert tone="green">{notice}</Alert>

        {banner && (
          <div className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4 ${banner.box}`}>
            <div>
              <p className="font-semibold">{banner.title}</p>
              {last.remark && <p className="mt-1">{last.remark}</p>}
            </div>
            {app.canResubmit && !editing && <Button onClick={() => setEditing(true)}>Edit &amp; Resubmit</Button>}
          </div>
        )}

        {editing ? (
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold">Update your application</h3>
              <Button variant="ghost" className="!px-3 !py-1" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
            <FormRenderer form={app.form} initial={app.answers} existingFiles={app.files} onSubmit={resubmit} busy={busy} submitLabel="Resubmit" />
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <Card className="p-5">
              <h3 className="font-semibold">Submitted details</h3>
              <dl className="mt-3 space-y-3">
                {app.form.fields.map((f) => {
                  const file = app.files.find((x) => x.key === f.key);
                  return row(
                    f.label,
                    f.type === 'file'
                      ? file ? <button onClick={() => view(file)} className="underline">{file.name}</button> : <span className="text-gray-400">Not provided</span>
                      : valueOf(f)
                  );
                })}
              </dl>
            </Card>
            <Card className="h-fit p-5">
              <h3 className="font-semibold">History</h3>
              <HistoryList items={app.history} />
            </Card>
          </div>
        )}
      </div>
    );
  }

  // =============== OFFICE VIEW ===============
  const myIndex = app.stages.findIndex((s) => String(s._id) === String(user._id));
  const withName = app.stages[app.stageIndex].name;
  let waitingNote = 'No decision is needed from your office.';
  if (app.status === 'pending' && myIndex < app.stageIndex) waitingNote = `You approved this. It has moved on to ${withName}.`;
  if (app.status === 'pending' && myIndex > app.stageIndex) waitingNote = `It is with ${withName} right now and will reach your office after they approve.`;
  if (app.status === 'correction') waitingNote = 'Waiting for the student to fix and resubmit.';
  if (app.status === 'completed') waitingNote = 'This application is complete.';
  if (app.status === 'rejected') waitingNote = 'This application was rejected.';

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">
        <Link to={backTo} className="hover:underline">Pending Applications</Link> / {app.form.title} / {app.student.loginId.toUpperCase()}
      </p>

      <Card className="p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold">Workflow position</h3>
          <StatusBadge status={app.status} />
        </div>
        <Stepper steps={buildSteps(app, user._id)} />
      </Card>

      <Alert>{error}</Alert>
      <Alert tone="green">{notice}</Alert>

      <div className="grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <Card className="p-5">
          <h3 className="font-semibold">Applicant and answers</h3>
          <dl className="mt-3 space-y-3">
            {row('Name', app.student.name)}
            {row('Roll number', app.student.loginId.toUpperCase())}
            {row('Department', `${app.student.department}, Year ${app.student.year}`)}
            {textFields.map((f) => row(f.label, valueOf(f)))}
          </dl>

          {fileFields.length > 0 && (
            <>
              <h3 className="mb-2 mt-6 font-semibold">Documents</h3>
              <div className="space-y-2">
                {fileFields.map((f) => {
                  const file = app.files.find((x) => x.key === f.key);
                  return (
                    <div key={f.key} className="flex items-center justify-between rounded-md border border-gray-200 px-3 py-2">
                      <span>{file ? file.name : <span className="text-gray-400">{f.label}: not provided</span>}</span>
                      {file && <Button variant="ghost" className="!px-3 !py-1" onClick={() => view(file)}>View</Button>}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </Card>

        <Card className="h-fit p-5">
          <h3 className="font-semibold">Decision</h3>
          {app.canAct ? (
            <div className="mt-3 space-y-3">
              <Field label="Comment">
                <textarea value={remark} onChange={(e) => setRemark(e.target.value)} rows={5} maxLength={1000} className={inputClass} placeholder="Required to reject or request a correction" />
              </Field>
              <Button variant="success" className="w-full" disabled={busy} onClick={() => decide('approve')}>Approve</Button>
              <Button variant="warn" className="w-full" disabled={busy} onClick={() => decide('correction')}>Request correction</Button>
              <Button variant="danger" className="w-full" disabled={busy} onClick={() => decide('reject')}>Reject</Button>
            </div>
          ) : (
            <p className="mt-3 text-sm text-gray-500">{waitingNote}</p>
          )}

          <h3 className="mt-6 font-semibold">Previous decisions</h3>
          <HistoryList items={app.history.filter((h) => h.action !== 'submitted')} />
        </Card>
      </div>
    </div>
  );
}