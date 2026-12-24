import { useNavigate } from 'react-router-dom';
import { Card, StatusBadge } from './ui';
import { fmtShort } from '../lib/format';

export default function OfficeTable({ rows }) {
  const navigate = useNavigate();
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-gray-200 text-gray-500">
          <tr>
            <th className="px-5 py-3 font-medium">Student</th>
            <th className="px-5 py-3 font-medium">Form</th>
            <th className="px-5 py-3 font-medium">Current stage</th>
            <th className="px-5 py-3 font-medium">Status</th>
            <th className="px-5 py-3 font-medium">Submitted</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r._id}
              onClick={() => navigate(`/applications/${r._id}`)}
              className={`cursor-pointer border-b border-gray-100 last:border-0 hover:bg-gray-50 ${r.awaiting ? 'shadow-[inset_3px_0_0_var(--color-navy)]' : ''}`}
            >
              <td className="px-5 py-3">
                <p className="font-medium">{r.student?.name}</p>
                <p className="text-xs text-gray-500">{r.student?.loginId.toUpperCase()}</p>
              </td>
              <td className="px-5 py-3">{r.form.title}</td>
              <td className="px-5 py-3">{r.status === 'completed' ? 'Done' : r.stage}</td>
              <td className="px-5 py-3"><StatusBadge status={r.status} /></td>
              <td className="px-5 py-3 text-gray-500">{fmtShort(r.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}