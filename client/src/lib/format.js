export const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
// "Civil Engineering · Year 1, 2"
export function describeAudience({ departments = [], years = [] }) {
  const dep = departments.length
    ? departments.length <= 2 ? departments.join(', ') : `${departments.length} departments`
    : 'All departments';
  const yr = years.length ? `Year ${[...years].sort().join(', ')}` : 'All years';
  return `${dep} · ${yr}`;
}

// "Goes to Civil Engineering → Hostel Office → Scholarship Office"
// "Goes to Civil Engineering → Hostel Office → Scholarship Office"
export function routeText(form) {
  if (form.route) {
    return form.route.length === 1 ? `Processed by ${form.route[0]}` : `Goes to ${form.route.join(' → ')}`;
  }
  if (form.conditional) return `Conditional route through ${form.workflow.length + 1} offices`;
  const names = [...form.workflow.map((w) => w.name), form.issuedBy.name];
  return names.length === 1 ? `Processed by ${names[0]}` : `Goes to ${names.join(' → ')}`;
}
export const fmtShort = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });