import { useEffect, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import api, { errMsg } from '../api';
import { useAuth } from '../context/AuthContext';
import { Alert, Card, Stat, inputClass } from '../components/ui';

const COLORS = { pending: '#6b7280', correction: '#b45309', completed: '#15803d', rejected: '#991b1b', navy: '#1e293b' };

const formatDuration = (hours) => {
  if (hours === null || hours === undefined) return '—';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${hours} h`;
  return `${(hours / 24).toFixed(1)} days`;
};

// A white card with a title and a fixed-height chart area
function ChartCard({ title, empty, children }) {
  return (
    <Card className="p-5">
      <h3 className="font-semibold">{title}</h3>
      <div className="mt-4 h-72">
        {empty ? (
          <p className="grid h-full place-items-center text-sm text-gray-500">No data yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}

export default function Analytics() {
  const { user } = useAuth();
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false; // ignore slower, outdated responses if the range changes quickly
    setError('');
    api.get('/analytics', { params: { days } })
      .then((res) => { if (!ignore) setData(res.data); })
      .catch((err) => { if (!ignore) setError(errMsg(err)); });
    return () => { ignore = true; };
  }, [days]);

  if (!data) return error ? <Alert>{error}</Alert> : <p className="text-gray-500">Loading…</p>;

  const { totals, byStatus } = data;
  const rate = totals.submitted ? Math.round((totals.completed / totals.submitted) * 100) : 0;
  const statusData = [
    { name: 'In progress', value: byStatus.pending, color: COLORS.pending },
    { name: 'Correction requested', value: byStatus.correction, color: COLORS.correction },
    { name: 'Approved', value: byStatus.completed, color: COLORS.completed },
    { name: 'Rejected', value: byStatus.rejected, color: COLORS.rejected },
  ].filter((s) => s.value > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-500">
          {user.role === 'admin' ? 'Across the whole institute.' : 'For applications that have reached your office.'}
        </p>
        <label className="flex items-center gap-2 text-sm">
          Trend period
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={`${inputClass} !w-auto`}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </label>
      </div>
      <Alert>{error}</Alert>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Submitted" value={totals.submitted} />
        <Stat label="Completed" value={totals.completed} tone="green" />
        <Stat label="Completion rate" value={`${rate}%`} />
        <Stat label="Avg processing time" value={formatDuration(totals.avgHours)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Applications by status" empty={statusData.length === 0}>
          <PieChart>
            <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>
              {statusData.map((s) => <Cell key={s.name} fill={s.color} />)}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ChartCard>

        <ChartCard title="Completed applications by form" empty={data.completedByForm.length === 0}>
          <BarChart data={data.completedByForm} layout="vertical" margin={{ left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="title" width={130} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Bar dataKey="count" name="Completed" fill={COLORS.completed} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ChartCard>

        <ChartCard title="Applications by student department" empty={data.byDepartment.length === 0}>
          <BarChart data={data.byDepartment} layout="vertical" margin={{ left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="department" width={200} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="count" name="Applications" fill={COLORS.navy} radius={[0, 4, 4, 0]} />
          </BarChart>
        </ChartCard>

        <ChartCard title="Decisions by office" empty={data.byOffice.length === 0}>
          <BarChart data={data.byOffice}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="office" tick={{ fontSize: 11 }} />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Legend />
            <Bar dataKey="approved" name="Approved" stackId="a" fill={COLORS.completed} />
            <Bar dataKey="corrections" name="Corrections requested" stackId="a" fill={COLORS.correction} />
            <Bar dataKey="rejected" name="Rejected" stackId="a" fill={COLORS.rejected} />
          </BarChart>
        </ChartCard>
      </div>

      <ChartCard title={`Submissions and completions, last ${data.days} days`} empty={data.trend.every((d) => !d.submitted && !d.completed)}>
        <LineChart data={data.trend}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} interval="preserveStartEnd" minTickGap={24} />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Legend />
          <Line type="monotone" dataKey="submitted" name="Submitted" stroke={COLORS.navy} strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="completed" name="Completed" stroke={COLORS.completed} strokeWidth={2} dot={false} />
        </LineChart>
      </ChartCard>
    </div>
  );
}