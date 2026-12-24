import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import ApplicationTable from '../../components/ApplicationTable';
import FormCard from '../../components/FormCard';
import { Alert, EmptyState, Stat } from '../../components/ui';

export default function Dashboard() {
  const [apps, setApps] = useState(null);
  const [forms, setForms] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/applications/mine'), api.get('/forms/available')])
      .then(([a, f]) => { setApps(a.data); setForms(f.data); })
      .catch((err) => setError(errMsg(err)));
  }, []);

  if (!apps || !forms) return error ? <Alert>{error}</Alert> : <p className="text-gray-500">Loading…</p>;

  const count = (status) => apps.filter((a) => a.status === status).length;
  const active = {};
  apps.forEach((a) => { if (['pending', 'correction'].includes(a.status)) active[a.form._id] = a._id; });

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total" value={apps.length} />
        <Stat label="In progress" value={count('pending')} />
        <Stat label="Approved" value={count('completed')} tone="green" />
        <Stat label="Needs correction" value={count('correction')} tone="amber" />
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Recent applications</h2>
        {apps.length ? <ApplicationTable rows={apps.slice(0, 5)} /> : <EmptyState title="Nothing submitted yet">Fill one of the forms below to start.</EmptyState>}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Available forms</h2>
          <Link to="/forms" className="text-sm text-gray-500 hover:text-gray-900">See all</Link>
        </div>
        {forms.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {forms.slice(0, 6).map((f) => <FormCard key={f._id} form={f} activeApplicationId={active[f._id]} />)}
          </div>
        ) : (
          <EmptyState title="No forms available yet">Forms issued to you will show up here.</EmptyState>
        )}
      </section>
    </div>
  );
}