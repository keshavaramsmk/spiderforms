import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api, { errMsg } from '../api';
import AuthCard from '../components/AuthCard';
import { Alert, Button, Field, inputClass } from '../components/ui';

export default function Signup() {
  const { user, signup } = useAuth();
  const [meta, setMeta] = useState({ departments: [], years: [] });
  const [form, setForm] = useState({ rollNumber: '', name: '', department: '', year: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Fill the dropdowns from the server, so the lists live in ONE place (constants.js)
  useEffect(() => {
    api.get('/auth/meta').then((res) => setMeta(res.data)).catch((err) => setError(errMsg(err)));
  }, []);

  if (user) return <Navigate to="/" replace />;

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setBusy(true);
    setError('');
    try {
      const { confirm, ...data } = form; // send everything except the confirm field
      await signup(data);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title="Create your account"
      subtitle="For B.Tech students. Use your institute roll number."
      footer={<>Already registered? <Link to="/login" className="font-medium text-navy underline">Log in</Link></>}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Alert>{error}</Alert>
        <Field label="Roll number">
          <input name="rollNumber" value={form.rollNumber} onChange={handleChange} className={inputClass} required autoFocus />
        </Field>
        <Field label="Full name">
          <input name="name" value={form.name} onChange={handleChange} className={inputClass} required />
        </Field>
        <Field label="Department">
          <select name="department" value={form.department} onChange={handleChange} className={inputClass} required>
            <option value="">Select…</option>
            {meta.departments.map((d) => <option key={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="Academic year">
          <select name="year" value={form.year} onChange={handleChange} className={inputClass} required>
            <option value="">Select…</option>
            {meta.years.map((y) => <option key={y} value={y}>Year {y}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Password">
            <input name="password" type="password" minLength={6} value={form.password} onChange={handleChange} className={inputClass} required />
          </Field>
          <Field label="Confirm password">
            <input name="confirm" type="password" value={form.confirm} onChange={handleChange} className={inputClass} required />
          </Field>
        </div>
        <Button className="w-full" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</Button>
      </form>
    </AuthCard>
  );
}