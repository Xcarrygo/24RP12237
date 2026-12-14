const router = require('express').Router();
const db = require('../config/db');
const { requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');

router.use(requireRole('supervisor'));

async function loadSupervisorProjects(email) {
  const [supervisors] = await db.execute(
    'SELECT * FROM Supervisor WHERE SupervisorEmail = ?',
    [email]
  );
  if (!supervisors.length) return { sup: null, projects: [] };

  const [projects] = await db.execute(`
    SELECT p.*, o.OptionName,
      st.StudentRegNumber, st.StudentFirstName, st.StudentLastName,
      st.StudentEmail, st.StudentPhoneNumber
    FROM Project p
    JOIN \`Option\` o ON o.OptionCode = p.OptionCode
    JOIN Student st ON st.StudentRegNumber = p.StudentRegNumber
    WHERE p.SupervisorEmail = ? AND p.ProjectStatus = 'Approved'
    ORDER BY p.CreatedAt DESC
  `, [email]);

  return { sup: supervisors[0], projects };
}

router.get('/', asyncHandler(async (req, res) => {
  const data = await loadSupervisorProjects(req.session.user.id);
  res.render('supervisor/dashboard', data);
}));

router.get('/projects/:code', asyncHandler(async (req, res) => {
  const { sup, projects } = await loadSupervisorProjects(req.session.user.id);
  const project = projects.find((item) => item.ProjectCode === req.params.code);
  if (!project) {
    req.session.flash = { type: 'error', msg: 'This project is not assigned to your account.' };
    return res.redirect('/supervisor');
  }

  const [messages] = await db.execute(`
    SELECT * FROM Message
    WHERE ProjectCode = ?
    ORDER BY CreatedAt ASC, MessageId ASC
  `, [project.ProjectCode]);

  res.render('supervisor/project', { sup, p: project, messages });
}));

router.post('/projects/:code/messages', asyncHandler(async (req, res) => {
  const { projects } = await loadSupervisorProjects(req.session.user.id);
  const project = projects.find((item) => item.ProjectCode === req.params.code);
  const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';

  if (!project) {
    req.session.flash = { type: 'error', msg: 'This project is not assigned to your account.' };
    return res.redirect('/supervisor');
  }
  if (!body || body.length > 5000) {
    req.session.flash = { type: 'error', msg: 'Message must contain 1–5000 characters.' };
    return res.redirect(`/supervisor/projects/${project.ProjectCode}`);
  }

  await db.execute(`
    INSERT INTO Message (ProjectCode, SenderRole, SenderName, Body)
    VALUES (?, 'supervisor', ?, ?)
  `, [project.ProjectCode, req.session.user.name, body]);
  res.redirect(`/supervisor/projects/${project.ProjectCode}`);
}));

module.exports = router;
