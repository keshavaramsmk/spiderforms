import { useEffect } from 'react';

export const inputClass =
  'w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/20';

export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
      {children}
    </label>
  );
}

const buttonStyles = {
  primary: 'bg-navy text-white hover:bg-navy-hover',
  ghost: 'border border-gray-300 bg-white text-gray-900 hover:bg-gray-50',
  danger: 'border border-red-300 bg-white text-red-700 hover:bg-red-50',
  success: 'bg-green-700 text-white hover:bg-green-800',
  warn: 'bg-amber-700 text-white hover:bg-amber-800',
};

// Use on <Link> when you want a link that looks like a button
export const buttonClass = (variant = 'primary') =>
  `inline-block rounded-md px-4 py-2 text-center text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${buttonStyles[variant]}`;

export function Button({ variant = 'primary', className = '', ...props }) {
  return <button className={`${buttonClass(variant)} ${className}`} {...props} />;
}

export function Alert({ children, tone = 'red' }) {
  if (!children) return null;
  const tones = {
    red: 'border-red-200 bg-red-50 text-red-800',
    green: 'border-green-200 bg-green-50 text-green-800',
    amber: 'border-amber-200 bg-amber-50 text-amber-900',
  };
  return (
    <div role="alert" className={`rounded-md border px-3 py-2 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}

export function Card({ className = '', ...props }) {
  return <div className={`rounded-lg border border-gray-200 bg-white ${className}`} {...props} />;
}

export function EmptyState({ title, children }) {
  return (
    <div className="rounded-lg border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm text-gray-500">{children}</p>
    </div>
  );
}


export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-lg bg-white p-6 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-4 text-lg font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  );
}
export function Badge({ tone = 'gray', children }) {
  const tones = {
    gray: 'bg-gray-200 text-gray-700',
    amber: 'bg-amber-100 text-amber-800',
    green: 'bg-green-100 text-green-800',
    red: 'bg-red-100 text-red-800',
  };
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>
  );
}
const STATUS = {
  pending: ['In progress', 'gray'],
  correction: ['Correction requested', 'amber'],
  rejected: ['Rejected', 'red'],
  completed: ['Approved', 'green'],
};
export const StatusBadge = ({ status }) => <Badge tone={STATUS[status][1]}>{STATUS[status][0]}</Badge>;

export function Stat({ label, value, tone = '' }) {
  const tones = { green: 'text-green-800', amber: 'text-amber-700', red: 'text-red-800', '': '' };
  return (
    <Card className="px-5 py-4">
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`text-3xl font-bold ${tones[tone]}`}>{value}</p>
    </Card>
  );
}