import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import OfficeTable from '../../components/OfficeTable';
import { Alert, Badge, EmptyState } from '../../components/ui';

export default function Submissions() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/applications/form/${id}`).then((res) => setData(res.data)).catch((err) => setError(errMsg(err)));
  }, [id]);

  if (!data) return error ? <div className="space-y-4"><Alert>{error}</Alert><Link to="/office/forms" className="text-sm underline">← My forms</Link></div> : <p className="text-gray-500">Loading…</p>;

  return (
    <div className="space-y-4">
      <Link to="/office/forms" className="text-sm text-gray-500 hover:text-gray-900">← My Forms</Link>
      <h2 className="text-lg font-semibold">{data.form.title} {!data.form.isOpen && <Badge>Closed</Badge>}</h2>
      {data.applications.length ? <OfficeTable rows={data.applications} /> : <EmptyState title="No submissions yet">Students will appear here once they submit this form.</EmptyState>}
    </div>
  );
}