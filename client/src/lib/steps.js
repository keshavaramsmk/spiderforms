import { fmtShort } from './format';

// Pass meId (the office's own id) to get the office view
export function buildSteps(app, meId) {
  const approved = app.history.filter((h) => h.action === 'approved');
  const stages = app.stages.map((stage, i) => {
    if (app.status === 'completed' || i < app.stageIndex)
      return { label: stage.name, state: 'done', sub: approved[i] ? `Approved ${fmtShort(approved[i].at)}` : 'Approved' };
    if (i === app.stageIndex) {
      if (app.status === 'rejected') return { label: stage.name, state: 'bad', sub: 'Rejected' };
      if (app.status === 'correction') return { label: stage.name, state: 'current', sub: 'Correction requested' };
      const mine = meId && String(stage._id) === String(meId);
      return { label: stage.name, state: 'current', sub: mine ? 'You are here' : 'In review' };
    }
    return { label: stage.name, state: 'todo', sub: 'Pending' };
  });
  if (meId) return stages;

  const done = app.status === 'completed';
  return [
    { label: 'Submitted', state: 'done', sub: fmtShort(app.createdAt) },
    ...stages,
    { label: 'Completed', state: done ? 'done' : 'todo', sub: done ? fmtShort(app.history[app.history.length - 1].at) : '' },
  ];
}