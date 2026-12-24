import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api';
import ApplicationTable from '../../components/ApplicationTable';
import { Alert, EmptyState } from '../../components/ui';

export default function MyApplications() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/applications/mine').then((res) => setRows(res.data)).catch((err) => setError(errMsg(err)));
  }, []);

  if (rows === null) return error ? <Alert>{error}</Alert> : <p className="text-gray-500">Loading…</p>;
  if (rows.length === 0)
    return (
      <EmptyState title="Nothing submitted yet">
        Browse <Link to="/forms" className="underline">available forms</Link> to start an application.
      </EmptyState>
    );
  return <ApplicationTable rows={rows} />;
}