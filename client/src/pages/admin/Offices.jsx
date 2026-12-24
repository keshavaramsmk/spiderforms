import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api';
import { Alert, Button, Card, EmptyState, Field, Modal, inputClass } from '../../components/ui';
import { fmtDate } from '../../lib/format';

export default function Offices() {
  const [offices, setOffices] = useState(null); 
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', loginId: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(null); 
  const [newPassword, setNewPassword] = useState('');
  const [modalError, setModalError] = useState('');

  const load = useCallback(
    () => api.get('/admin/offices').then((res) => setOffices(res.data)).catch((err) => setError(errMsg(err))),
    []
  );
  useEffect(() => { load(); }, [load]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const addOffice = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/admin/offices', form);
      setForm({ name: '', loginId: '', password: '' });
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
    setBusy(false);
  };

  const removeOffice = async (office) => {
    if (!window.confirm(`Remove ${office.name}? Its account will be deleted.`)) return;
    setError('');
    try {
      await api.delete(`/admin/offices/${office._id}`);
      await load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const closeModal = useCallback(() => { setResetting(null); setNewPassword(''); setModalError(''); }, []);

  const resetPassword = async (e) => {
    e.preventDefault();
    setBusy(true);
    setModalError('');
    try {
      await api.patch(`/admin/offices/${resetting._id}/password`, { password: newPassword });
      closeModal();
    } catch (err) {
      setModalError(errMsg(err));
    }
    setBusy(false);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <p className="text-sm text-gray-500">
          Each department or office has one account. It can create forms and process applications.
        </p>
        <Alert>{error}</Alert>

        {offices === null ? (
          <p className="text-gray-500">Loading…</p>
        ) : offices.length === 0 ? (
          <EmptyState title="No accounts yet">Add the first department or office using the form.</EmptyState>
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 text-gray-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Login ID</th>
                  <th className="px-5 py-3 font-medium">Added</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {offices.map((o) => (
                  <tr key={o._id} className="border-b border-gray-100 last:border-0">
                    <td className="px-5 py-3 font-medium">{o.name}</td>
                    <td className="px-5 py-3">{o.loginId}</td>
                    <td className="px-5 py-3 text-gray-500">{fmtDate(o.createdAt)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <Button variant="ghost" className="mr-2 !px-3 !py-1" onClick={() => setResetting(o)}>Reset password</Button>
                      <Button variant="danger" className="!px-3 !py-1" onClick={() => removeOffice(o)}>Remove</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>

      <Card className="h-fit p-5">
        <h2 className="font-semibold">Add an account</h2>
        <form onSubmit={addOffice} className="mt-4 space-y-4">
          <Field label="Name">
            <input name="name" placeholder="e.g. Hostel Office" value={form.name} onChange={handleChange} className={inputClass} required />
          </Field>
          <Field label="Login ID">
            <input name="loginId" placeholder="e.g. hostel" value={form.loginId} onChange={handleChange} className={inputClass} required />
          </Field>
          <Field label="Password">
            <input name="password" type="password" minLength={6} value={form.password} onChange={handleChange} className={inputClass} required />
          </Field>
          <Button className="w-full" disabled={busy}>Add account</Button>
        </form>
      </Card>

      {resetting && (
        <Modal title={`New password for ${resetting.name}`} onClose={closeModal}>
          <form onSubmit={resetPassword} className="space-y-4">
            <Alert>{modalError}</Alert>
            <Field label="New password">
              <input type="password" minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputClass} required autoFocus />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={closeModal}>Cancel</Button>
              <Button disabled={busy}>Save</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}