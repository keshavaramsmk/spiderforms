import { useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import OfficeTable from '../../components/OfficeTable';
import { Alert, EmptyState } from '../../components/ui';

export default function Pending() {
  const [tab, setTab] = useState('awaiting');
  const [rows, setRows] = useState(null);
  const [awaitingCount, setAwaitingCount] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/applications/stats').then((res) => setAwaitingCount(res.data.awaiting)).catch(() => {});
  }, []);

  useEffect(() => {
    let ignore = false; // if you switch tabs quickly, ignore the slower, outdated response
    setRows(null);
    setError('');
    api.get('/applications/inbox', { params: { scope: tab } })
      .then((res) => { if (!ignore) setRows(res.data); })
      .catch((err) => { if (!ignore) setError(errMsg(err)); });
    return () => { ignore = true; };
  }, [tab]);

  const tabClass = (name) =>
    `-mb-px border-b-2 px-3 py-2 text-sm ${tab === name ? 'border-navy font-semibold text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-900'}`;

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">Applications that need your review, and everything that has passed through your office.</p>
      <div className="flex gap-1 border-b border-gray-300">
        <button className={tabClass('awaiting')} onClick={() => setTab('awaiting')}>
          Waiting for you{awaitingCount !== null && ` (${awaitingCount})`}
        </button>
        <button className={tabClass('all')} onClick={() => setTab('all')}>All</button>
      </div>
      <Alert>{error}</Alert>
      {rows === null ? (
        !error && <p className="text-gray-500">Loading…</p>
      ) : rows.length === 0 ? (
        <EmptyState title={tab === 'awaiting' ? 'You are all caught up' : 'No applications yet'}>
          {tab === 'awaiting' ? 'New applications appear here when they reach your office.' : 'Applications show up once students submit forms that route through you.'}
        </EmptyState>
      ) : (
        <OfficeTable rows={rows} />
      )}
    </div>
  );
}