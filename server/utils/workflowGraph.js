const User = require('../models/User');
const AppError = require('./AppError');
const escapeRegex = require('./escapeRegex');
const { ROLES, DEPARTMENTS, YEARS } = require('../config/constants');

const MAX_EDGES = 30;
const DEPT = 'dept'; 
const FIELDS = { year: YEARS.map(String), department: DEPARTMENTS }; 

const idOf = (x) => String(x?._id || x);


const normalize = (raw) =>
  (Array.isArray(raw) ? raw : []).map((e) => ({
    from: !e?.from || e.from === 'start' ? null : String(e.from),
    to: String(e?.to || ''),
    when: e?.when?.field
      ? { field: String(e.when.field), values: (Array.isArray(e.when.values) ? e.when.values : []).map(String) }
      : null,
  }));


const ordered = (edges) => [...edges.filter((e) => e.when), ...edges.filter((e) => !e.when)];


function validateGraph(edges, issuerId, names) {
  const issuer = idOf(issuerId);
  const exists = (id) => id === DEPT || names.has(id);
  const label = (id) => (id === DEPT ? 'The department office' : names.get(id) || 'Unknown office');
  const key = (from) => (from === null ? 'start' : from);
  const errors = [];

  if (edges.length === 0) return ['Add at least one routing step.'];
  if (edges.length > MAX_EDGES) return [`A workflow can have at most ${MAX_EDGES} steps.`];

 
  edges.forEach((e, i) => {
    const n = `Step ${i + 1}`;
    if (e.from !== null && !exists(e.from)) errors.push(`${n}: the “from” office does not exist.`);
    if (!exists(e.to)) errors.push(`${n}: the “to” office does not exist.`);
    if (e.from === issuer) errors.push(`${n}: your office is the final stage, so nothing can come after it.`);
    if (e.from !== null && e.from === e.to) errors.push(`${n}: an office cannot lead to itself.`);
    if (e.when) {
      const allowed = FIELDS[e.when.field];
      if (!allowed) errors.push(`${n}: unknown condition “${e.when.field}”.`);
      else if (e.when.values.length === 0) errors.push(`${n}: choose at least one value for the condition.`);
      else if (e.when.values.some((v) => !allowed.includes(v))) errors.push(`${n}: the condition has an invalid value.`);
    }
  });
  if (errors.length) return [...new Set(errors)]; 

 
  const out = new Map(); 
  const nodes = new Set(); 
  edges.forEach((e) => {
    out.set(key(e.from), [...(out.get(key(e.from)) || []), e]);
    if (e.from) nodes.add(e.from);
    nodes.add(e.to);
  });

  if (!out.has('start')) errors.push('Add a step that starts from “Student (start)”.');
  if (!nodes.has(issuer)) errors.push('No step leads to your office, so applications could never finish.');

  for (const [from, list] of out) {
    const otherwise = list.filter((e) => !e.when).length;
    const who = from === 'start' ? 'Student (start)' : label(from);
    if (otherwise === 0) errors.push(`${who} needs one “otherwise” step, so every student has a next stage.`);
    if (otherwise > 1) errors.push(`${who} has more than one “otherwise” step. Keep only one.`);
  }
  for (const id of nodes) if (id !== issuer && !out.has(id)) errors.push(`${label(id)} has no next step.`);

  
  const next = new Map();
  edges.forEach((e) => next.set(key(e.from), [...(next.get(key(e.from)) || []), e.to]));
  const state = new Map();
  let loops = false;
  const visit = (node) => {
    if (state.get(node) === 1) { loops = true; return; }
    if (state.get(node) === 2) return;
    state.set(node, 1);
    (next.get(node) || []).forEach((n) => visit(n));
    state.set(node, 2);
  };
  visit('start');
  nodes.forEach((n) => visit(n));
  if (loops) errors.push('The workflow loops back on itself. A route cannot contain a cycle.');

  
  const seen = new Set(['start']);
  const queue = ['start'];
  while (queue.length) {
    (next.get(queue.shift()) || []).forEach((n) => {
      if (!seen.has(n)) { seen.add(n); queue.push(n); }
    });
  }
  nodes.forEach((id) => { if (!seen.has(id)) errors.push(`${label(id)} can never be reached from the start.`); });

  return [...new Set(errors)];
}


async function findDeptOffice(department) {
  if (!department) return null;
  const office = await User.findOne({
    role: ROLES.OFFICE,
    name: new RegExp(`^${escapeRegex(String(department))}$`, 'i'),
  }).select('_id');
  return office ? String(office._id) : null;
}


function resolveRoute(rawEdges, issuerId, student, deptOffice = null) {
  const edges = ordered(normalize(rawEdges));
  const issuer = idOf(issuerId);
  const route = [];
  let current = null; 
  let finished = false;

  for (let step = 0; step <= edges.length && !finished; step++) {
    
    const chosen = edges.find(
      (e) => e.from === current && (!e.when || e.when.values.includes(String(student[e.when.field])))
    );
    if (!chosen) throw new AppError(409, 'This form’s workflow has no route for your year or department. Please contact the office.');

    if (chosen.to === DEPT) {
      if (!deptOffice) throw new AppError(409, `There is no office account for your department (${student.department}). Please contact the admin.`);
      route.push(deptOffice);
    } else {
      route.push(chosen.to);
    }
    finished = chosen.to === issuer;
    current = chosen.to;
  }

  if (!finished) throw new AppError(409, 'This form’s workflow is invalid. Please contact the office.');
  if (new Set(route).size !== route.length)
    throw new AppError(409, 'The route would visit the same office twice for your department. Please contact the office.');
  return route;
}


async function resolveStages(form, student) {
  if (!form.routing?.edges?.length) return [...form.workflow, form.issuedBy].filter(Boolean).map(idOf); // the simple Level 1 way
  const usesDept = form.routing.edges.some((e) => e.from === DEPT || e.to === DEPT);
  const deptOffice = usesDept ? await findDeptOffice(student.department) : null;
  return resolveRoute(form.routing.edges, form.issuedBy, student, deptOffice);
}

module.exports = { DEPT, normalize, validateGraph, resolveRoute, resolveStages, findDeptOffice };