import { fmtShort } from '../lib/format';

const LABEL = {
  submitted: 'Submitted',
  approved: 'Approved',
  rejected: 'Rejected',
  correction_requested: 'Correction requested',
  resubmitted: 'Resubmitted',
};

export default function HistoryList({ items }) {
  if (items.length === 0) return <p className="mt-3 text-sm text-gray-500">Nothing yet.</p>;
  return (
    <ul className="mt-3 space-y-3">
      {[...items].reverse().map((h, i) => (
        <li key={i}>
          <p>
            <strong>{LABEL[h.action]}</strong> by {['submitted', 'resubmitted'].includes(h.action) ? 'student' : h.byName}
          </p>
          <p className="text-xs text-gray-500">
            {fmtShort(h.at)}
            {h.remark && ` · ${h.remark}`}
          </p>
        </li>
      ))}
    </ul>
  );
}