import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../api';
import { Alert, Button, Card, Field, inputClass } from '../components/ui';

export default function Account() {
  const { user, changePassword } = useAuth();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleChange = (e) => { setForm({ ...form, [e.target.name]: e.target.value }); setDone(false); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.next !== form.confirm) return setError('New passwords do not match.');
    setBusy(true);
    setError('');
    try {
      await changePassword(form.current, form.next);
      setForm({ current: '', next: '', confirm: '' });
      setDone(true);
    } catch (err) {
      setError(errMsg(err));
    }
    setBusy(false);
  };

  return (
    <div className="max-w-md space-y-4">
      <Card className="p-5">
        <p className="font-semibold">{user.name}</p>
        <p className="text-sm text-gray-500">Login ID: {user.loginId}</p>
      </Card>
      <Card className="p-5">
        <h2 className="font-semibold">Change password</h2>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <Alert>{error}</Alert>
          {done && <Alert tone="green">Password updated.</Alert>}
          <Field label="Current password">
            <input name="current" type="password" value={form.current} onChange={handleChange} className={inputClass} required />
          </Field>
          <Field label="New password">
            <input name="next" type="password" minLength={6} value={form.next} onChange={handleChange} className={inputClass} required />
          </Field>
          <Field label="Confirm new password">
            <input name="confirm" type="password" value={form.confirm} onChange={handleChange} className={inputClass} required />
          </Field>
          <Button disabled={busy}>Update password</Button>
        </form>
      </Card>
    </div>
  );
}