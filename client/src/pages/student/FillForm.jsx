import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../../api';
import FormRenderer from '../../components/FormRenderer';
import { Alert, Card } from '../../components/ui';
import { routeText } from '../../lib/format';

export default function FillForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/forms/${id}`).then((res) => setForm(res.data)).catch((err) => setError(errMsg(err)));
  }, [id]);

  const submit = async (data) => {
    data.append('formId', id);
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/applications', data); // axios sets the multipart headers for us
      navigate(`/applications/${res.data._id}`);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (!form) {
    return (
      <div className="space-y-4">
        <Alert>{error}</Alert>
        {error ? <Link to="/forms" className="text-sm underline">← Back to forms</Link> : <p className="text-gray-500">Loading…</p>}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/forms" className="text-sm text-gray-500 hover:text-gray-900">← Available Forms</Link>
      <Card className="p-5">
        <h2 className="text-lg font-semibold">{form.title}</h2>
        {form.description && <p className="mt-1 text-gray-500">{form.description}</p>}
        <p className="mt-3 text-sm text-gray-500">{routeText(form)}</p>
      </Card>
      <Alert>{form.routeError || error}</Alert>
      {!form.routeError && (
        <Card className="p-5">
          <FormRenderer form={form} onSubmit={submit} busy={busy} />
        </Card>
      )}
    </div>
  );
}