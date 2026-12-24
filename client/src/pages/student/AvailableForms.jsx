import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import FormCard from '../../components/FormCard';
import { Alert, EmptyState, inputClass } from '../../components/ui';

export default function AvailableForms() {
  const [forms, setForms] = useState(null);
  const [active, setActive] = useState({}); // formId → application id, for open applications
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    Promise.all([api.get('/forms/available'), api.get('/applications/mine')])
      .then(([f, a]) => {
        setForms(f.data);
        const map = {};
        a.data.forEach((app) => {
          if (['pending', 'correction'].includes(app.status)) map[app.form._id] = app._id;
        });
        setActive(map);
      })
      .catch((err) => setError(errMsg(err)));
  }, []);

  if (forms === null) return error ? <Alert>{error}</Alert> : <p className="text-gray-500">Loading…</p>;
  const shown = forms.filter((f) => f.title.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-500">Forms issued to you by departments and offices.</p>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search forms" className={`${inputClass} sm:!w-60`} />
      </div>
      {shown.length === 0 ? (
        <EmptyState title={forms.length ? 'No forms match your search' : 'No forms available yet'}>
          {forms.length ? 'Try a different word.' : 'When an office issues a form to you, it will show up here.'}
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((f) => <FormCard key={f._id} form={f} activeApplicationId={active[f._id]} />)}
        </div>
      )}
    </div>
  );
}