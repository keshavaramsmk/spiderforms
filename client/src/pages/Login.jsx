import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api';
import AuthCard from '../components/AuthCard';
import { Alert, Button, Field, inputClass } from '../components/ui';

export default function Login() {
  const { user, login } = useAuth();
  const [form, setForm] = useState({ loginId: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();

  
  if (user) return <Navigate to="/" replace />;

  
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault(); 
    setBusy(true); 
    setError('');
    try {
      await login(form.loginId, form.password); 
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title="Log in"
      subtitle="Students use their roll number. Departments and offices use the ID they were given."
      footer={<>New student? <Link to="/signup" className="font-medium text-navy underline">Create an account</Link></>}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Alert tone="amber">{params.get('expired') && 'Your session ended. Please log in again.'}</Alert>
        <Alert>{error}</Alert>
        <Field label="Roll number or office ID">
          <input name="loginId" value={form.loginId} onChange={handleChange} className={inputClass} required autoFocus />
        </Field>
        <Field label="Password">
          <input name="password" type="password" value={form.password} onChange={handleChange} className={inputClass} required />
        </Field>
        <Button className="w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</Button>
      </form>
    </AuthCard>
  );
}