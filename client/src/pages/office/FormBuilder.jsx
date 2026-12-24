import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../../api';
import { useAuth } from '../../context/AuthContext';
import RoutingEditor, { newEdge, toApiEdges } from '../../components/RoutingEditor';
import { Alert, Button, Card, Field, inputClass } from '../../components/ui';

const TYPES = [
  ['text', 'Short text'],
  ['textarea', 'Long text'],
  ['number', 'Number'],
  ['date', 'Date'],
  ['select', 'Dropdown'],
  ['file', 'File upload'],
];
const MAX_FIELDS = 30;


let nextId = 1;
const newField = () => ({ id: nextId++, label: '', type: 'text', required: true, optionsText: '' });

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
      className={`rounded-full border px-3 py-1 text-sm ${
        on ? 'border-navy bg-navy text-white' : 'border-gray-300 bg-white hover:bg-gray-50'
      }`}
    >
      {children}
    </button>
  );
}

export default function FormBuilder() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [meta, setMeta] = useState({ departments: [], years: [] });
  const [offices, setOffices] = useState([]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState([newField()]);
  const [departments, setDepartments] = useState([]);
  const [years, setYears] = useState([]);
  const [mode, setMode] = useState('direct'); 
  const [workflow, setWorkflow] = useState([]); 
  const [edges, setEdges] = useState(() => [newEdge()]); 

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/auth/meta'), api.get('/forms/offices')])
      .then(([m, o]) => { setMeta(m.data); setOffices(o.data); })
      .catch((err) => setError(errMsg(err)));
  }, []);

  const updateField = (id, patch) => setFields(fields.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  const officeName = (id) => offices.find((o) => o._id === id)?.name || '';

  const showError = (message) => {
    setError(message);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === 'multi' && workflow.length === 0) return showError('Add at least one office, or choose direct processing.');
    if (mode === 'conditional' && edges.length === 0) return showError('Add at least one routing step.');

    setBusy(true);
    setError('');
    try {
      await api.post('/forms', {
        title,
        description,
        fields: fields.map((f) => ({
          label: f.label,
          type: f.type,
          required: f.required,
          options: f.type === 'select' ? f.optionsText.split(',').map((s) => s.trim()).filter(Boolean) : [],
        })),
        audience: { departments, years },
        workflow: mode === 'multi' ? workflow : [],
        routing: { edges: mode === 'conditional' ? toApiEdges(edges) : [] }, // the server validates the whole graph again
      });
      navigate('/office/forms');
    } catch (err) {
      showError(errMsg(err));
      setBusy(false);
    }
  };

  const remainingOffices = offices.filter((o) => !workflow.includes(o._id));

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-6">
      <Alert>{error}</Alert>

      <Card className="space-y-4 p-5">
        <h2 className="font-semibold">Basics</h2>
        <Field label="Title">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Bonafide Certificate" maxLength={120} className={inputClass} required />
        </Field>
        <Field label="Description (optional)">
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={1000} className={inputClass} />
        </Field>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="font-semibold">Fields</h2>
        <p className="text-sm text-gray-500">These are the questions students will answer. They can't be changed after the form is issued.</p>
        {fields.map((f, i) => (
          <div key={f.id} className="space-y-3 rounded-md border border-gray-200 bg-gray-50 p-3">
            <div className="grid gap-2 sm:grid-cols-[1fr_170px]">
              <input value={f.label} onChange={(e) => updateField(f.id, { label: e.target.value })} placeholder="Question or label" maxLength={200} className={inputClass} required />
              <select value={f.type} onChange={(e) => updateField(f.id, { type: e.target.value })} className={inputClass}>
                {TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            {f.type === 'select' && (
              <input value={f.optionsText} onChange={(e) => updateField(f.id, { optionsText: e.target.value })} placeholder="Choices, separated by commas" className={inputClass} required />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={f.required} onChange={(e) => updateField(f.id, { required: e.target.checked })} />
                Required
              </label>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" className="!px-3 !py-1" disabled={i === 0} onClick={() => setFields(move(fields, i, -1))}>Up</Button>
                <Button type="button" variant="ghost" className="!px-3 !py-1" disabled={i === fields.length - 1} onClick={() => setFields(move(fields, i, 1))}>Down</Button>
                <Button type="button" variant="danger" className="!px-3 !py-1" disabled={fields.length === 1} onClick={() => setFields(fields.filter((x) => x.id !== f.id))}>Remove</Button>
              </div>
            </div>
          </div>
        ))}
        <Button type="button" variant="ghost" disabled={fields.length >= MAX_FIELDS} onClick={() => setFields([...fields, newField()])}>Add field</Button>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="font-semibold">Who receives it</h2>
        <p className="text-sm text-gray-500">Select none to include everyone in that group.</p>
        <div>
          <p className="mb-2 text-sm font-medium">Departments</p>
          <div className="flex flex-wrap gap-2">
            {meta.departments.map((d) => <Chip key={d} on={departments.includes(d)} onClick={() => setDepartments(toggle(departments, d))}>{d}</Chip>)}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">Academic years</p>
          <div className="flex flex-wrap gap-2">
            {meta.years.map((y) => <Chip key={y} on={years.includes(y)} onClick={() => setYears(toggle(years, y))}>Year {y}</Chip>)}
          </div>
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="font-semibold">How it is processed</h2>
        <label className="flex cursor-pointer items-start gap-3">
          <input type="radio" className="mt-1" checked={mode === 'direct'} onChange={() => setMode('direct')} />
          <span><strong>Direct processing</strong><br /><span className="text-sm text-gray-500">Only your office reviews it.</span></span>
        </label>
        <label className="flex cursor-pointer items-start gap-3">
          <input type="radio" className="mt-1" checked={mode === 'multi'} onChange={() => setMode('multi')} />
          <span><strong>Multi-stage verification</strong><br /><span className="text-sm text-gray-500">It passes through other offices first, in the order you set. Your office processes it last.</span></span>
        </label>
        <label className="flex cursor-pointer items-start gap-3">
          <input type="radio" className="mt-1" checked={mode === 'conditional'} onChange={() => setMode('conditional')} />
          <span><strong>Conditional routing</strong><br /><span className="text-sm text-gray-500">The route depends on the student’s year or department. One form, different routes.</span></span>
        </label>

        {mode === 'multi' && (
          <div className="space-y-2">
            {workflow.map((id, i) => (
              <div key={id} className="flex items-center justify-between rounded-md border border-gray-200 bg-gray-50 px-3 py-2">
                <span className="text-sm">{i + 1}. {officeName(id)}</span>
                <div className="flex gap-1">
                  <Button type="button" variant="ghost" className="!px-3 !py-1" disabled={i === 0} onClick={() => setWorkflow(move(workflow, i, -1))}>Up</Button>
                  <Button type="button" variant="ghost" className="!px-3 !py-1" disabled={i === workflow.length - 1} onClick={() => setWorkflow(move(workflow, i, 1))}>Down</Button>
                  <Button type="button" variant="danger" className="!px-3 !py-1" onClick={() => setWorkflow(workflow.filter((w) => w !== id))}>Remove</Button>
                </div>
              </div>
            ))}
            <select value="" onChange={(e) => e.target.value && setWorkflow([...workflow, e.target.value])} className={inputClass}>
              <option value="">Add an office to the sequence…</option>
              {remainingOffices.map((o) => <option key={o._id} value={o._id}>{o.name}</option>)}
            </select>
            <p className="text-sm text-gray-500">
              Student → {workflow.map(officeName).join(' → ')}{workflow.length ? ' → ' : ''}Your office → Completed
            </p>
          </div>
        )}

        {mode === 'conditional' && (
          <RoutingEditor edges={edges} onChange={setEdges} offices={offices} me={{ _id: user._id, name: user.name }} meta={meta} />
        )}
      </Card>

      <div className="flex justify-end">
        <Button disabled={busy}>{busy ? 'Issuing…' : 'Issue form'}</Button>
      </div>
    </form>
  );
}