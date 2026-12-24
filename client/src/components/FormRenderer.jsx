import { useState } from 'react';
import { Alert, Button, Field, inputClass } from './ui';

const MAX_BYTES = 5 * 1024 * 1024;

export default function FormRenderer({ form, initial = {}, existingFiles = [], onSubmit, busy, submitLabel = 'Submit application' }) {
  const [values, setValues] = useState(initial);
  const [files, setFiles] = useState({}); 
  const [fileError, setFileError] = useState('');

  const setValue = (key, value) => setValues((prev) => ({ ...prev, [key]: value }));

  const pickFile = (key, e) => {
    const file = e.target.files[0];
    setFileError('');
    if (file && file.size > MAX_BYTES) {
      setFileError(`“${file.name}” is larger than 5 MB.`);
      e.target.value = ''; 
      return;
    }
    setFiles((prev) => {
      const next = { ...prev };
      if (file) next[key] = file; else delete next[key];
      return next;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const data = new FormData();
    data.append('answers', JSON.stringify(values));
    Object.entries(files).forEach(([key, file]) => data.append(key, file));
    onSubmit(data);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <Alert>{fileError}</Alert>
      {form.fields.map((f) => {
        const existing = existingFiles.find((x) => x.key === f.key);
        const label = <>{f.label}{f.required && <span className="text-red-700"> *</span>}</>;
        const common = { value: values[f.key] ?? '', onChange: (e) => setValue(f.key, e.target.value), required: f.required, className: inputClass };
        return (
          <Field key={f.key} label={label}>
            {f.type === 'text' && <input {...common} maxLength={500} />}
            {f.type === 'textarea' && <textarea {...common} rows={4} maxLength={5000} />}
            {f.type === 'number' && <input {...common} type="number" step="any" />}
            {f.type === 'date' && <input {...common} type="date" />}
            {f.type === 'select' && (
              <select {...common}>
                <option value="">Select…</option>
                {f.options.map((o) => <option key={o}>{o}</option>)}
              </select>
            )}
            {f.type === 'file' && (
              <>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                  required={f.required && !existing}
                  onChange={(e) => pickFile(f.key, e)}
                  className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-gray-200 file:px-3 file:py-2 file:text-sm file:font-semibold"
                />
                <span className="mt-1 block text-xs text-gray-500">
                  {existing ? `Current file: ${existing.name}. Choose another to replace it.` : 'PDF, image or Word file, up to 5 MB.'}
                </span>
              </>
            )}
          </Field>
        );
      })}
      <div className="flex justify-end">
        <Button disabled={busy}>{busy ? 'Sending…' : submitLabel}</Button>
      </div>
    </form>
  );
}