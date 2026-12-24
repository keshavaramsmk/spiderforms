const router = require('express').Router();
const path = require('path');
const mongoose = require('mongoose');
const Application = require('../models/Application');
const Form = require('../models/Form');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const buildSubmission = require('../utils/submission');
const { visibleTo } = require('../utils/formAccess');
const { handleUpload, persist, readDecrypted, removeFiles } = require('../utils/storage');
const { protect } = require('../middleware/auth');
const { ROLES } = require('../config/constants');
const { resolveStages } = require('../utils/workflowGraph');


const same = (a, b) => !!a && !!b && String(a._id || a) === String(b._id || b);
const stageView = (s) => (s ? { _id: s._id, name: s.name } : { _id: null, name: 'Removed office' });


const rowView = (a, me = null) => ({
  _id: a._id,
  form: { _id: a.form?._id, title: a.form?.title || 'Deleted form' },
  student: a.student?.name ? { name: a.student.name, loginId: a.student.loginId } : undefined,
  issuedBy: stageView(a.stages[a.stages.length - 1]).name, 
  stage: stageView(a.stages[a.stageIndex]).name,
  status: a.status,
  awaiting: a.status === 'pending' && same(a.stages[a.stageIndex], me),
  createdAt: a.createdAt,
  updatedAt: a.updatedAt,
});

const detailView = (a, user) => ({
  _id: a._id,
  form: { _id: a.form._id, title: a.form.title, description: a.form.description, fields: a.form.fields },
  student: a.student && { name: a.student.name, loginId: a.student.loginId, department: a.student.department, year: a.student.year },
  answers: a.answers,
  files: a.files.map((f) => ({ key: f.key, name: f.name, stored: f.stored })),
  stages: a.stages.map(stageView),
  stageIndex: a.stageIndex,
  status: a.status,
  history: a.history,
  createdAt: a.createdAt,
  updatedAt: a.updatedAt,
  canAct: user.role === ROLES.OFFICE && a.status === 'pending' && same(a.stages[a.stageIndex], user),
  canResubmit: user.role === ROLES.STUDENT && a.status === 'correction',
});

const notFound = () => new AppError(404, 'Application not found.'); 
const checkId = (id) => { if (!mongoose.isValidObjectId(id)) throw notFound(); };


async function findViewable(id, user) {
  checkId(id);
  const app = await Application.findById(id)
    .populate('form', 'title description fields')
    .populate('student', 'name loginId department year')
    .populate('stages', 'name');
  let allowed = false;
  if (app && user.role === ROLES.STUDENT) allowed = same(app.student, user);
  if (app && user.role === ROLES.OFFICE) {
    const idx = app.stages.findIndex((s) => same(s, user));
    allowed = idx >= 0 && (idx <= app.stageIndex || idx === app.stages.length - 1);
  }
  if (!allowed) throw notFound();
  return app;
}

const withRefs = (query) => query.populate('form', 'title').populate('student', 'name loginId').populate('stages', 'name');


router.post('/', protect(ROLES.STUDENT), handleUpload, async (req, res) => {
  let written = [];
  try {
    const formId = String(req.body?.formId || '');
    if (!mongoose.isValidObjectId(formId)) throw new AppError(400, 'Invalid form.');
    const form = await Form.findById(formId);
    if (!form || !visibleTo(form, req.user)) throw new AppError(404, 'This form is not available to you.');

    
    const stages = await resolveStages(form, req.user); 
    const stillThere = await User.countDocuments({ _id: { $in: stages }, role: ROLES.OFFICE });
    if (stillThere !== new Set(stages.map(String)).size)
      throw new AppError(409, 'This form is unavailable because an office in its sequence was removed.');

    if (await Application.exists({ form: form._id, student: req.user._id, isActive: true }))
      throw new AppError(409, 'You already have an open application for this form.');

    const built = buildSubmission(form, req.body.answers, req.files || []); 
    const saved = await persist(built.files); 
    written = saved.written;

    let app;
    try {
      app = await Application.create({
        form: form._id,
        student: req.user._id,
        answers: built.answers,
        files: saved.files,
        stages,
        history: [{ action: 'submitted', byName: req.user.name }],
      });
    } catch (err) {
      
      if (err.code === 11000) throw new AppError(409, 'You already have an open application for this form.');
      throw err;
    }
    res.status(201).json({ _id: app._id });
  } catch (err) {
    await removeFiles(written); 
    throw err;
  }
});


router.get('/mine', protect(ROLES.STUDENT), async (req, res) => {
  const apps = await withRefs(Application.find({ student: req.user._id }).sort('-updatedAt').limit(200));
  res.json(apps.map((a) => rowView(a)));
});


router.put('/:id/resubmit', protect(ROLES.STUDENT), handleUpload, async (req, res) => {
  let written = [];
  let done = false;
  try {
    checkId(req.params.id);
    const app = await Application.findOne({ _id: req.params.id, student: req.user._id }).populate('form');
    if (!app) throw notFound();
    if (app.status !== 'correction') throw new AppError(409, 'This application is not waiting for a correction.');
    if (!app.form) throw new AppError(409, 'The form for this application no longer exists.');

    const previous = app.files.map((f) => f.toObject());
    const built = buildSubmission(app.form, req.body?.answers, req.files || [], previous);
    const saved = await persist(built.files); 
    written = saved.written;
    const { answers } = built;
    const files = saved.files;

    
    const changed = app.form.fields
      .filter((f) =>
        f.type === 'file'
          ? files.find((x) => x.key === f.key)?.stored !== previous.find((x) => x.key === f.key)?.stored
          : (answers[f.key] || '') !== (app.answers?.[f.key] || '')
      )
      .map((f) => f.label);

    
    const updated = await Application.findOneAndUpdate(
      { _id: app._id, student: req.user._id, status: 'correction' },
      {
        $set: { answers, files, status: 'pending', isActive: true },
        $push: {
          history: {
            action: 'resubmitted',
            byName: req.user.name,
            remark: changed.length ? `Updated: ${changed.join(', ')}` : 'No fields were changed.',
            at: new Date(),
          },
        },
      },
      { new: true }
    );
    if (!updated) throw new AppError(409, 'This application was already updated. Reload the page.');
    done = true;

   
    await removeFiles(previous.filter((o) => !files.some((n) => n.stored === o.stored)).map((o) => o.stored));
    res.json({ ok: true });
  } catch (err) {
    if (!done) await removeFiles(written);
    throw err;
  }
});


router.get('/stats', protect(ROLES.OFFICE), async (req, res) => {
  const me = req.user._id;
  const reached = { stages: me, $expr: { $lte: [{ $indexOfArray: ['$stages', me] }, '$stageIndex'] } };
  const forms = await Form.find({ issuedBy: me }).sort('-createdAt').select('title isOpen');

  const [byStatus, awaiting, perForm] = await Promise.all([
    Application.aggregate([{ $match: reached }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Application.countDocuments({
      stages: me,
      status: 'pending',
      $expr: { $eq: [{ $arrayElemAt: ['$stages', '$stageIndex'] }, me] },
    }),
    Application.aggregate([
      { $match: { form: { $in: forms.map((f) => f._id) } } },
      { $group: { _id: '$form', total: { $sum: 1 }, open: { $sum: { $cond: ['$isActive', 1, 0] } } } },
    ]),
  ]);

  const counts = { pending: 0, correction: 0, rejected: 0, completed: 0 };
  byStatus.forEach((s) => { counts[s._id] = s.n; });
  res.json({
    awaiting,
    counts,
    forms: forms.map((f) => {
      const c = perForm.find((x) => same(x._id, f._id));
      return { _id: f._id, title: f.title, isOpen: f.isOpen, total: c?.total || 0, open: c?.open || 0 };
    }),
  });
});


router.get('/inbox', protect(ROLES.OFFICE), async (req, res) => {
  const me = req.user._id;
  const filter = { stages: me, $expr: { $lte: [{ $indexOfArray: ['$stages', me] }, '$stageIndex'] } };
  if (req.query.scope === 'awaiting') {
    filter.status = 'pending';
    filter.$expr = { $eq: [{ $arrayElemAt: ['$stages', '$stageIndex'] }, me] };
  }
  const apps = await withRefs(Application.find(filter).sort('-updatedAt').limit(200));
  res.json(apps.map((a) => rowView(a, me)));
});


router.get('/form/:formId', protect(ROLES.OFFICE), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.formId)) throw new AppError(404, 'Form not found.');
  const form = await Form.findOne({ _id: req.params.formId, issuedBy: req.user._id }).select('title isOpen');
  if (!form) throw new AppError(404, 'Form not found.');
  const apps = await withRefs(Application.find({ form: form._id }).sort('-updatedAt').limit(200));
  res.json({ form: { _id: form._id, title: form.title, isOpen: form.isOpen }, applications: apps.map((a) => rowView(a, req.user._id)) });
});


router.post('/:id/action', protect(ROLES.OFFICE), async (req, res) => {
  checkId(req.params.id);
  const action = String(req.body?.action || '');
  const remark = String(req.body?.remark || '').trim();
  if (!['approve', 'reject', 'correction'].includes(action)) throw new AppError(400, 'Unknown action.');
  if (action !== 'approve' && !remark) throw new AppError(400, 'Add a remark so the student knows why.');
  if (remark.length > 1000) throw new AppError(400, 'Remark can be at most 1000 characters.');

  const app = await Application.findById(req.params.id).select('stages stageIndex status');
  if (!app || !app.stages.some((s) => same(s, req.user))) throw notFound(); 
  if (!same(app.stages[app.stageIndex], req.user)) throw new AppError(403, 'This application is not waiting on you.');
  if (app.status !== 'pending') throw new AppError(409, 'This application is no longer waiting for a decision.');

  const isLast = app.stageIndex === app.stages.length - 1;
  const $set = {};
  const update = {
    $push: {
      history: {
        action: { approve: 'approved', reject: 'rejected', correction: 'correction_requested' }[action],
        byName: req.user.name,
        remark,
        at: new Date(),
      },
    },
  };
  if (action === 'approve' && isLast) Object.assign($set, { status: 'completed', isActive: false, completedAt: new Date() });
  if (action === 'approve' && !isLast) update.$inc = { stageIndex: 1 };
  if (action === 'reject') Object.assign($set, { status: 'rejected', isActive: false });
  if (action === 'correction') $set.status = 'correction';
  if (Object.keys($set).length) update.$set = $set;

 
  const updated = await Application.findOneAndUpdate(
    { _id: app._id, status: 'pending', stageIndex: app.stageIndex },
    update,
    { new: true }
  );
  if (!updated) throw new AppError(409, 'Someone else just updated this application. Reload to see the latest.');
  res.json({ ok: true, status: updated.status });
});


const TYPES = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};


router.get('/:id/files/:stored', protect(ROLES.STUDENT, ROLES.OFFICE), async (req, res) => {
  const app = await findViewable(req.params.id, req.user); 
  const file = app.files.find((f) => f.stored === req.params.stored); 
  if (!file) throw new AppError(404, 'File not found.');
  const data = await readDecrypted(file); 

  const ext = path.extname(file.name).toLowerCase();
  const inline = ['.pdf', '.png', '.jpg', '.jpeg'].includes(ext);
  res.set({
    'Content-Type': TYPES[ext] || 'application/octet-stream',
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Cache-Control': 'private, no-store', 
  });
  res.send(data);
});


router.get('/:id', protect(ROLES.STUDENT, ROLES.OFFICE), async (req, res) => {
  const app = await findViewable(req.params.id, req.user);
  res.json(detailView(app, req.user));
});

module.exports = router;