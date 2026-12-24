import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { Alert, Badge, Button, Card, EmptyState, buttonClass } from '../../components/ui';
import { describeAudience, fmtDate, routeText } from '../../lib/format';

export default function MyForms() {
  const [forms, setForms] = useState(null);
  const [counts, setCounts] = useState({});
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [f, s] = await Promise.all([api.get('/forms/mine'), api.get('/applications/stats')]);
      const map = {};
      s.data.forms.forEach((x) => { map[x._id] = x; });
      setCounts(map);
      setForms(f.data);
    } catch (err) {
      setError(errMsg(err));
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggleOpen = async (form) => {
    if (form.isOpen && !window.confirm('Students will no longer be able to submit this form. Close it?')) return;
    setBusyId(form._id);
    setError('');
    try {
      await api.patch(`/forms/${form._id}/open`, { isOpen: !form.isOpen });
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
    setBusyId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-gray-500">Forms your office has issued.</p>
        <Link to="/office/forms/new" className={buttonClass()}>Create form</Link>
      </div>
      <Alert>{error}</Alert>

      {forms === null ? (
        !error && <p className="text-gray-500">Loading…</p>
      ) : forms.length === 0 ? (
        <EmptyState title="No forms yet">Create a form to start collecting applications.</EmptyState>
      ) : (
        forms.map((f) => {
          const c = counts[f._id] || { total: 0, open: 0 };
          return (
            <Card key={f._id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h3 className="font-semibold">{f.title} {!f.isOpen && <Badge>Closed</Badge>}</h3>
                <p className="mt-1 text-sm text-gray-500">{routeText(f)}</p>
                <p className="text-sm text-gray-500">
                  {describeAudience(f.audience)} · created {fmtDate(f.createdAt)}
                </p>
                <p className="text-sm text-gray-500">{c.total} submission{c.total === 1 ? '' : 's'} · {c.open} open</p>
              </div>
              <div className="flex gap-2">
                <Link to={`/office/forms/${f._id}/submissions`} className={buttonClass('ghost')}>Submissions</Link>
                <Button variant="ghost" disabled={busyId === f._id} onClick={() => toggleOpen(f)}>{f.isOpen ? 'Close form' : 'Reopen'}</Button>
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}