import { useState } from 'react';
import api, { errMsg } from '../api';
import { Alert, Button, inputClass } from './ui';

let nextEdgeId = 1;
export const newEdge = () => ({ id: nextEdgeId++, from: 'start', to: '', field: '', values: [] });


export const toApiEdges = (edges) =>
  edges.map((e) => ({ from: e.from, to: e.to, when: e.field ? { field: e.field, values: e.values } : null }));

const toggle = (list, item) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
const move = (list, i, step) => {
  const j = i + step;
  if (j < 0 || j >= list.length) return list;
  const copy = [...list];
  [copy[i], copy[j]] = [copy[j], copy[i]];
  return copy;
};

function Chip({ on, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-3 py-1 text-sm ${on ? 'border-navy bg-navy text-white' : 'border-gray-300 bg-white hover:bg-gray-50'}`}
    >
      {children}
    </button>
  );
}


export default function RoutingEditor({ edges, onChange, offices, me, meta }) {
  const [sample, setSample] = useState({ year: '', department: '' });
  const [result, setResult] = useState(null);
  const [checkError, setCheckError] = useState('');
  const [checking, setChecking] = useState(false);

  
  const change = (next) => {
    onChange(next);
    setResult(null);
  };
  const update = (id, patch) => change(edges.map((e) => (e.id === id ? { ...e, ...patch } : e)));

  const useExample = () =>
    change([
      { id: nextEdgeId++, from: 'start', to: 'dept', field: 'year', values: ['1'] },
      { id: nextEdgeId++, from: 'start', to: me._id, field: '', values: [] },
      { id: nextEdgeId++, from: 'dept', to: me._id, field: '', values: [] },
    ]);

  const check = async () => {
    setChecking(true);
    setCheckError('');
    setResult(null);
    try {
      const hasSample = sample.year && sample.department;
      const res = await api.post('/forms/routing/check', { edges: toApiEdges(edges), sample: hasSample ? sample : undefined });
      setResult(res.data);
    } catch (err) {
      setCheckError(errMsg(err));
    }
    setChecking(false);
  };

  const officeOptions = offices.map((o) => <option key={o._id} value={o._id}>{o.name}</option>);

  return (
    <div className="space-y-4">
      <div className="space-y-1 text-sm text-gray-500">
        <p>Each step says where an application goes next. Steps with a condition are tried first, in the order listed. The “always” step is used when no condition matches.</p>
        <p>Your office is the final stage, and nothing can come after it.</p>
      </div>

      {edges.map((e, i) => (
        <div key={e.id} className="space-y-3 rounded-md border border-gray-200 bg-gray-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Step {i + 1}</p>
          <div className="grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
            <select value={e.from} onChange={(ev) => update(e.id, { from: ev.target.value })} className={inputClass} aria-label="From">
              <option value="start">Student (start)</option>
              <option value="dept">Student’s department office</option>
              {officeOptions}
            </select>
            <span className="text-center text-gray-400">→</span>
            <select value={e.to} onChange={(ev) => update(e.id, { to: ev.target.value })} className={inputClass} aria-label="To" required>
              <option value="">Choose where it goes…</option>
              <option value="dept">Student’s department office</option>
              {officeOptions}
              <option value={me._id}>{me.name} (my office, final stage)</option>
            </select>
          </div>

          <div className="space-y-2">
            <select
              value={e.field}
              onChange={(ev) => update(e.id, { field: ev.target.value, values: [] })}
              className={`${inputClass} sm:!w-72`}
              aria-label="Condition"
            >
              <option value="">Always (otherwise)</option>
              <option value="year">If the student’s year is…</option>
              <option value="department">If the student’s department is…</option>
            </select>
            {e.field === 'year' && (
              <div className="flex flex-wrap gap-2">
                {meta.years.map((y) => (
                  <Chip key={y} on={e.values.includes(String(y))} onClick={() => update(e.id, { values: toggle(e.values, String(y)) })}>Year {y}</Chip>
                ))}
              </div>
            )}
            {e.field === 'department' && (
              <div className="flex flex-wrap gap-2">
                {meta.departments.map((d) => (
                  <Chip key={d} on={e.values.includes(d)} onClick={() => update(e.id, { values: toggle(e.values, d) })}>{d}</Chip>
                ))}
              </div>
            )}
          </div>

          <div className="flex gap-1">
            <Button type="button" variant="ghost" className="!px-3 !py-1" disabled={i === 0} onClick={() => change(move(edges, i, -1))}>Up</Button>
            <Button type="button" variant="ghost" className="!px-3 !py-1" disabled={i === edges.length - 1} onClick={() => change(move(edges, i, 1))}>Down</Button>
            <Button type="button" variant="danger" className="!px-3 !py-1" disabled={edges.length === 1} onClick={() => change(edges.filter((x) => x.id !== e.id))}>Remove</Button>
          </div>
        </div>
      ))}

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="ghost" onClick={() => change([...edges, newEdge()])}>Add step</Button>
        <Button type="button" variant="ghost" onClick={useExample}>Use the Hostel example</Button>
      </div>

      <div className="space-y-3 rounded-md border border-gray-200 p-3">
        <p className="text-sm font-semibold">Check this workflow</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <select value={sample.year} onChange={(ev) => setSample({ ...sample, year: ev.target.value })} className={inputClass} aria-label="Sample year">
            <option value="">Try a sample student: year…</option>
            {meta.years.map((y) => <option key={y} value={y}>Year {y}</option>)}
          </select>
          <select value={sample.department} onChange={(ev) => setSample({ ...sample, department: ev.target.value })} className={inputClass} aria-label="Sample department">
            <option value="">…and department</option>
            {meta.departments.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <Button type="button" variant="ghost" disabled={checking} onClick={check}>{checking ? 'Checking…' : 'Check workflow'}</Button>

        <Alert>{checkError}</Alert>
        {result && (
          <div className="space-y-2">
            {result.valid ? (
              <Alert tone="green">
                The workflow is valid.
                {result.route && <> This student’s route: <strong>{['Student', ...result.route, 'Completed'].join(' → ')}</strong></>}
              </Alert>
            ) : (
              <Alert>
                <ul className="list-disc space-y-1 pl-5">{result.errors.map((m) => <li key={m}>{m}</li>)}</ul>
              </Alert>
            )}
            {result.warnings?.length > 0 && (
              <Alert tone="amber">
                <ul className="list-disc space-y-1 pl-5">{result.warnings.map((m) => <li key={m}>{m}</li>)}</ul>
              </Alert>
            )}
          </div>
        )}
      </div>
    </div>
  );
}