import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import OfficeTable from '../../components/OfficeTable';
import { Alert, EmptyState, Stat } from '../../components/ui';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/applications/stats'), api.get('/applications/inbox', { params: { scope: 'awaiting' } })])
      .then(([s, r]) => { setStats(s.data); setRows(r.data); })
      .catch((err) => setError(errMsg(err)));
  }, []);

  if (!stats || !rows) return error ? <Alert>{error}</Alert> : <p className="text-gray-500">Loading…</p>;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Waiting for you" value={stats.awaiting} tone="amber" />
        <Stat label="Forms issued" value={stats.forms.length} />
        <Stat label="Approved" value={stats.counts.completed} tone="green" />
        <Stat label="Rejected" value={stats.counts.rejected} tone="red" />
      </div>
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Pending applications</h2>
          <Link to="/office/pending" className="text-sm text-gray-500 hover:text-gray-900">See all</Link>
        </div>
        {rows.length ? <OfficeTable rows={rows.slice(0, 5)} /> : <EmptyState title="You are all caught up">New applications appear here when they reach your office.</EmptyState>}
      </section>
    </div>
  );
}