const router = require('express').Router();
const Application = require('../models/Application');
const Form = require('../models/Form');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const TZ = 'Asia/Kolkata'; 
const DAY = 24 * 60 * 60 * 1000;
const dayKey = (date) => date.toLocaleDateString('en-CA', { timeZone: TZ }); 
const perDay = (field) => ({ $dateToString: { format: '%Y-%m-%d', date: `$${field}`, timezone: TZ } });
const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.n]));
const isStatus = (name) => ({ $cond: [{ $eq: ['$status', name] }, 1, 0] });

router.get('/', protect(ROLES.ADMIN, ROLES.OFFICE), async (req, res) => {
  const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30; 
  const isAdmin = req.user.role === ROLES.ADMIN;
  const me = req.user._id;
  const since = new Date(Date.now() - days * DAY);

  
  const scope = isAdmin ? {} : { stages: me, $expr: { $lte: [{ $indexOfArray: ['$stages', me] }, '$stageIndex'] } };
  
  const decisionFilter = {
    'history.action': { $in: ['approved', 'rejected', 'correction_requested'] },
    ...(isAdmin ? {} : { 'history.byName': req.user.name }),
  };

  const [totals, byStatus, completedByForm, byDepartment, decisions, submittedPerDay, completedPerDay] = await Promise.all([
    Application.aggregate([
      { $match: scope },
      {
        $group: {
          _id: null,
          submitted: { $sum: 1 },
          completed: { $sum: isStatus('completed') },
          
          avgMs: { $avg: { $cond: [{ $eq: ['$status', 'completed'] }, { $subtract: ['$completedAt', '$createdAt'] }, null] } },
        },
      },
    ]),
    Application.aggregate([{ $match: scope }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    Application.aggregate([
      { $match: { ...scope, status: 'completed' } },
      { $group: { _id: '$form', n: { $sum: 1 } } },
      { $sort: { n: -1 } },
      { $limit: 10 },
    ]),
    Application.aggregate([
      { $match: scope },
      { $lookup: { from: User.collection.name, localField: 'student', foreignField: '_id', as: 'who' } },
      { $unwind: '$who' },
      { $group: { _id: '$who.department', n: { $sum: 1 } } },
      { $sort: { n: -1 } },
    ]),
    Application.aggregate([
      { $match: scope },
      { $unwind: '$history' },
      { $match: decisionFilter },
      { $group: { _id: { office: '$history.byName', action: '$history.action' }, n: { $sum: 1 } } },
    ]),
    Application.aggregate([{ $match: { ...scope, createdAt: { $gte: since } } }, { $group: { _id: perDay('createdAt'), n: { $sum: 1 } } }]),
    Application.aggregate([
      { $match: { ...scope, status: 'completed', completedAt: { $gte: since } } },
      { $group: { _id: perDay('completedAt'), n: { $sum: 1 } } },
    ]),
  ]);

  
  const forms = await Form.find({ _id: { $in: completedByForm.map((x) => x._id) } }).select('title');
  const titleOf = (id) => forms.find((f) => String(f._id) === String(id))?.title || 'Deleted form';

  
  const offices = {};
  decisions.forEach(({ _id, n }) => {
    const row = (offices[_id.office] ||= { office: _id.office, approved: 0, rejected: 0, corrections: 0 });
    if (_id.action === 'approved') row.approved = n;
    if (_id.action === 'rejected') row.rejected = n;
    if (_id.action === 'correction_requested') row.corrections = n;
  });

  
  const sMap = toMap(submittedPerDay);
  const cMap = toMap(completedPerDay);
  const trend = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = dayKey(new Date(Date.now() - i * DAY));
    trend.push({ date: key, submitted: sMap[key] || 0, completed: cMap[key] || 0 });
  }

  const t = totals[0] || {};
  const counts = toMap(byStatus);
  res.json({
    scope: isAdmin ? 'institute' : 'office',
    days,
    totals: {
      submitted: t.submitted || 0,
      completed: t.completed || 0,
      avgHours: t.avgMs ? Number((t.avgMs / 36e5).toFixed(1)) : null,
    },
    byStatus: { pending: counts.pending || 0, correction: counts.correction || 0, rejected: counts.rejected || 0, completed: counts.completed || 0 },
    completedByForm: completedByForm.map((x) => ({ title: titleOf(x._id), count: x.n })),
    byDepartment: byDepartment.map((x) => ({ department: x._id || 'Unknown', count: x.n })),
    byOffice: Object.values(offices).sort((a, b) => b.approved + b.rejected + b.corrections - (a.approved + a.rejected + a.corrections)),
    trend,
  });
});

module.exports = router;