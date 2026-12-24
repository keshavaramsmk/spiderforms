import { Link, useNavigate } from 'react-router-dom';
import { Card, StatusBadge } from './ui';
import { fmtShort } from '../lib/format';

export default function ApplicationTable({ rows }) {
  const navigate = useNavigate();
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-gray-200 text-gray-500">
          <tr>
            <th className="px-5 py-3 font-medium">Form</th>
            <th className="px-5 py-3 font-medium">Issued by</th>
            <th className="px-5 py-3 font-medium">Status</th>
            <th className="px-5 py-3 font-medium">Submitted</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r._id} onClick={() => navigate(`/applications/${r._id}`)} className="cursor-pointer border-b border-gray-100 last:border-0 hover:bg-gray-50">
              <td className="px-5 py-3 font-medium">
                <Link to={`/applications/${r._id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{r.form.title}</Link>
              </td>
              <td className="px-5 py-3">{r.issuedBy}</td>
              <td className="px-5 py-3"><StatusBadge status={r.status} /></td>
              <td className="px-5 py-3 text-gray-500">{fmtShort(r.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}