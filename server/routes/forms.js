const router = require('express').Router();
const Form = require('../models/Form');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');
const { visibleTo } = require('../utils/formAccess');
const { protect } = require('../middleware/auth');
const { ROLES, DEPARTMENTS, YEARS, FIELD_TYPES } = require('../config/constants');
const mongoose = require('mongoose');
const { DEPT, normalize, validateGraph, resolveRoute, resolveStages, findDeptOffice } = require('../utils/workflowGraph');

const LIMITS = { fields: 30, options: 20, stages: 8 };


const named = (u) => (u ? { _id: u._id, name: u.name } : { _id: null, name: 'Removed office' });
const formView = (f) => ({
  _id: f._id,
  title: f.title,
  description: f.description,
  fields: f.fields,
  audience: f.audience,
  isOpen: f.isOpen,
  createdAt: f.createdAt,
  issuedBy: named(f.issuedBy),
  workflow: f.workflow.map(named),
  conditional: (f.routing?.edges?.length || 0) > 0,
});


function cleanFields(raw) {
  if (!Array.isArray(raw) || raw.length === 0) throw new AppError(400, 'Add at least one field.');
  if (raw.length > LIMITS.fields) throw new AppError(400, `A form can have at most ${LIMITS.fields} fields.`);

  const seen = new Set();
  return raw.map((f, i) => {
    const label = String(f?.label || '').trim().replace(/\s+/g, ' ');
    const type = String(f?.type || '');
    if (!label || label.length > 200) throw new AppError(400, `Field ${i + 1} needs a label (up to 200 characters).`);
    if (!FIELD_TYPES.includes(type)) throw new AppError(400, `Field ${i + 1} has an invalid type.`);
    if (seen.has(label.toLowerCase())) throw new AppError(400, `Two fields are both called “${label}”.`);
    seen.add(label.toLowerCase());

    let options = [];
    if (type === 'select') {
      options = [...new Set((Array.isArray(f.options) ? f.options : []).map((o) => String(o).trim()).filter(Boolean))];
      if (options.length < 2) throw new AppError(400, `“${label}” needs at least two choices.`);
      if (options.length > LIMITS.options) throw new AppError(400, `“${label}” can have at most ${LIMITS.options} choices.`);
    }
    return { key: `q${i + 1}`, label, type, required: !!f.required, options };
  });
}

const pick = (list, allowed, what) => {
  const items = [...new Set(Array.isArray(list) ? list : [])];
  if (items.some((x) => !allowed.includes(x))) throw new AppError(400, `Invalid ${what} selected.`);
  return items;
};
const toNumbers = (list) => (Array.isArray(list) ? list.map(Number) : []);

async function cleanWorkflow(raw, me) {
  const ids = (Array.isArray(raw) ? raw : []).map(String);
  if (new Set(ids).size !== ids.length) throw new AppError(400, 'An office appears twice in the sequence.');
  if (ids.includes(String(me._id)))
    throw new AppError(400, 'Your office processes the application last automatically. Remove it from the sequence.');
  if (ids.length > LIMITS.stages) throw new AppError(400, `A sequence can have at most ${LIMITS.stages} offices.`);
  const found = await User.countDocuments({ _id: { $in: ids }, role: ROLES.OFFICE });
  if (found !== ids.length) throw new AppError(400, 'One of the selected offices does not exist.');
  return ids; // order matters, so we keep it exactly as sent
}

async function checkRouting(rawEdges, me) {
  const edges = normalize(rawEdges);
  const ids = [...new Set(edges.flatMap((e) => [e.from, e.to]).filter((id) => id && mongoose.isValidObjectId(id)))];
  const offices = await User.find({ _id: { $in: ids }, role: ROLES.OFFICE }).select('name');
  const names = new Map(offices.map((o) => [String(o._id), o.name]));
  names.set(String(me._id), me.name); 
  return { edges, errors: validateGraph(edges, me._id, names) };
}




router.get('/offices', protect(ROLES.OFFICE), async (req, res) => {
  const offices = await User.find({ role: ROLES.OFFICE, _id: { $ne: req.user._id } }).sort('name');
  res.json(offices.map((o) => ({ _id: o._id, name: o.name })));
});


router.post('/routing/check', protect(ROLES.OFFICE), async (req, res) => {
  const { edges, errors } = await checkRouting(req.body?.edges, req.user);
  const result = { valid: errors.length === 0, errors, warnings: [] };


  if (edges.some((e) => e.from === DEPT || e.to === DEPT)) {
    const offices = await User.find({ role: ROLES.OFFICE }).select('name');
    const have = new Set(offices.map((o) => o.name.toLowerCase()));
    result.warnings = DEPARTMENTS.filter((d) => !have.has(d.toLowerCase())).map(
      (d) => `No office account is named “${d}”, so students of that department cannot use the department step.`
    );
  }

  const sample = req.body?.sample;
  if (result.valid && sample?.year && sample?.department) {
    try {
      const student = { year: Number(sample.year), department: String(sample.department) };
      const deptOffice = await findDeptOffice(student.department);
      const route = resolveRoute(edges, req.user._id, student, deptOffice);
      const docs = await User.find({ _id: { $in: route } }).select('name');
      result.route = route.map((id) => docs.find((d) => String(d._id) === id)?.name || 'Unknown office');
    } catch (err) {
      result.valid = false;
      result.errors = [err.message];
    }
  }
  res.json(result);
});


router.get('/available', protect(ROLES.STUDENT), async (req, res) => {
  const { department, year } = req.user;
  const forms = await Form.find({
    isOpen: true,
    $and: [
      { $or: [{ 'audience.departments': { $size: 0 } }, { 'audience.departments': department }] },
      { $or: [{ 'audience.years': { $size: 0 } }, { 'audience.years': year }] },
    ],
  })
    .sort('-createdAt')
    .populate('issuedBy workflow', 'name');
  res.json(forms.map(formView));
});


router.get('/mine', protect(ROLES.OFFICE), async (req, res) => {
  const forms = await Form.find({ issuedBy: req.user._id }).sort('-createdAt').populate('issuedBy workflow', 'name');
  res.json(forms.map(formView));
});


router.post('/', protect(ROLES.OFFICE), async (req, res) => {
  const body = req.body || {};
  const title = String(body.title || '').trim().replace(/\s+/g, ' ');
  const description = String(body.description || '').trim();
  if (!title || title.length > 120) throw new AppError(400, 'Give the form a title (up to 120 characters).');
  if (description.length > 1000) throw new AppError(400, 'Description can be at most 1000 characters.');

  const fields = cleanFields(body.fields);
  const audience = {
    departments: pick(body.audience?.departments, DEPARTMENTS, 'department'),
    years: pick(toNumbers(body.audience?.years), YEARS, 'year'),
  };
  let workflow = [];
  let routing = { edges: [] };
  if (Array.isArray(body.routing?.edges) && body.routing.edges.length > 0) {
    
    const check = await checkRouting(body.routing.edges, req.user);
    if (check.errors.length) throw new AppError(400, check.errors.join(' '));
    routing = { edges: check.edges.map((e) => ({ from: e.from, to: e.to, when: e.when || {} })) };
    workflow = [...new Set(check.edges.flatMap((e) => [e.from, e.to]).filter(Boolean))].filter(
      (id) => id !== DEPT && id !== String(req.user._id)
    );
  } else {
    workflow = await cleanWorkflow(body.workflow, req.user); 
  }

  
  if (await Form.exists({ issuedBy: req.user._id, isOpen: true, title: new RegExp(`^${escapeRegex(title)}$`, 'i') }))
    throw new AppError(409, 'You already have an open form with this title.');

  const form = await Form.create({ title, description, issuedBy: req.user._id, fields, audience, workflow, routing });
  await form.populate('issuedBy workflow', 'name');
  res.status(201).json(formView(form));
});


router.patch('/:id/open', protect(ROLES.OFFICE), async (req, res) => {
  if (typeof req.body?.isOpen !== 'boolean') throw new AppError(400, 'isOpen must be true or false.');

  const form = await Form.findOne({ _id: req.params.id, issuedBy: req.user._id }).populate('issuedBy workflow', 'name');
  if (!form) throw new AppError(404, 'Form not found.'); 

  if (req.body.isOpen && form.workflow.some((o) => !o))
    throw new AppError(409, 'An office in this form’s sequence was removed, so it cannot be reopened.');

  form.isOpen = req.body.isOpen;
  await form.save();
  res.json(formView(form));
});


router.get('/:id', protect(ROLES.STUDENT, ROLES.OFFICE), async (req, res) => {
  const form = await Form.findById(req.params.id).populate('issuedBy workflow', 'name');
  const allowed =
    form &&
    (req.user.role === ROLES.OFFICE ? String(form.issuedBy?._id) === String(req.user._id) : visibleTo(form, req.user));
  if (!allowed) throw new AppError(404, 'Form not found.');

  const view = formView(form);
  if (req.user.role === ROLES.STUDENT) {
    
    try {
      const ids = await resolveStages(form, req.user);
      const docs = await User.find({ _id: { $in: ids } }).select('name');
      view.route = ids.map((id) => docs.find((d) => String(d._id) === id)?.name || 'Removed office');
    } catch (err) {
      view.route = null;
      view.routeError = err.message;
    }
  }
  res.json(view);
});

module.exports = router;