const router = require('express').Router();
const crypto = require('crypto');
const db = require('../config/db');
const { requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');

router.use(requireRole('student'));

const newCode = () => `PRJ-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
const SELECT = `
  SELECT p.*, o.OptionName
  FROM Project p
  JOIN \`Option\` o ON o.OptionCode = p.OptionCode
`;
const clean = (value) => typeof value === 'string' ? value.trim() : '';
const getOptions = async () => (await db.query(`
  SELECT o.OptionCode, o.OptionName, d.DepartmentName
  FROM \`Option\` o
  JOIN Department d ON d.OptionCode = o.OptionCode
  ORDER BY d.DepartmentName, o.OptionName
`))[0];
const getOwn = async (req) => (await db.execute(
  SELECT + ' WHERE p.ProjectCode = ? AND p.StudentRegNumber = ?',
  [req.params.code, req.session.user.id]
))[0][0];
const fields = (body) => [
  clean(body.name), clean(body.problems), clean(body.solutions), clean(body.abstract),
  clean(body.dissertation) || null, clean(body.sourceCodes) || null, clean(body.optionCode)
];
const toP = (body) => ({
  ProjectName: clean(body.name),
  ProjectProblems: clean(body.problems),
  ProjectSolutions: clean(body.solutions),
  ProjectAbstract: clean(body.abstract),
  ProjectDissertation: clean(body.dissertation),
  ProjectSourceCodes: clean(body.sourceCodes),
  OptionCode: clean(body.optionCode)
});
const missing = (body) => ![
  body.name, body.problems, body.solutions, body.abstract, body.optionCode
].every((value) => typeof value === 'string' && value.trim());
const duplicate = async (name, optionCode, exceptCode = '') => (await db.execute(`
  SELECT ProjectCode
  FROM Project
  WHERE LOWER(ProjectName) = LOWER(?)
    AND OptionCode = ?
    AND ProjectStatus <> 'Rejected'
    AND ProjectCode <> ?
  LIMIT 1
`, [clean(name), clean(optionCode), exceptCode]))[0].length > 0;

router.get('/', asyncHandler(async (req, res) => {
  const [projects] = await db.execute(
    SELECT + ' WHERE p.StudentRegNumber = ? ORDER BY p.CreatedAt DESC',
    [req.session.user.id]
  );
  res.render('student/dashboard', { projects });
}));

router.get('/search', asyncHandler(async (req, res) => {
  const q = clean(req.query.q);
  const like = `%${q}%`;
  const [results] = q ? await db.execute(
    SELECT + ` WHERE p.ProjectStatus = 'Approved'
      AND (p.ProjectName LIKE ? OR p.ProjectProblems LIKE ? OR p.ProjectAbstract LIKE ?)
      ORDER BY p.CreatedAt DESC LIMIT 100`,
    [like, like, like]
  ) : [[]];
  res.render('student/search', { q, results });
}));

router.get('/projects/new', asyncHandler(async (req, res) => {
  res.render('student/form', {
    title: 'Submit Project Proposal',
    action: '/student/projects',
    p: {},
    options: await getOptions()
  });
}));

router.post('/projects', asyncHandler(async (req, res) => {
  const body = req.body || {};
  const options = await getOptions();
  const back = (message) => res.status(400).render('student/form', {
    title: 'Submit Project Proposal',
    action: '/student/projects',
    p: toP(body),
    options,
    flash: { type: 'error', msg: message }
  });

  if (missing(body)) return back('Please fill all required fields.');
  if (clean(body.name).length > 200) return back('Project name cannot exceed 200 characters.');
  if (![...options].some((option) => option.OptionCode === clean(body.optionCode))) {
    return back('Choose a valid department option.');
  }
  if (await duplicate(body.name, body.optionCode)) {
    return back('A project with this name already exists under the selected option. Please choose a different title.');
  }

  await db.execute(`
    INSERT INTO Project
      (ProjectCode, ProjectName, ProjectProblems, ProjectSolutions, ProjectAbstract,
       ProjectDissertation, ProjectSourceCodes, OptionCode, StudentRegNumber)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [newCode(), ...fields(body), req.session.user.id]);

  req.session.flash = { type: 'ok', msg: 'Proposal submitted to the Program for review.' };
  res.redirect('/student');
}));

router.get('/projects/:code', asyncHandler(async (req, res) => {
  const project = await getOwn(req);
  if (!project) return res.redirect('/student');

  const [supervisors] = project.SupervisorEmail
    ? await db.execute(
        'SELECT SupervisorEmail, SupervisorFirstName, SupervisorLastName FROM Supervisor WHERE SupervisorEmail = ?',
        [project.SupervisorEmail]
      )
    : [[]];

  const [messages] = await db.execute(`
    SELECT * FROM Message
    WHERE ProjectCode = ?
    ORDER BY CreatedAt ASC, MessageId ASC
  `, [project.ProjectCode]);

  res.render('student/project', { p: project, supervisors, messages });
}));

router.post('/projects/:code/messages', asyncHandler(async (req, res) => {
  const project = await getOwn(req);
  const body = clean(req.body.body);

  if (!project) return res.redirect('/student');
  if (project.ProjectStatus !== 'Approved' || !project.SupervisorEmail) {
    req.session.flash = { type: 'error', msg: 'Messaging becomes available after a supervisor is assigned.' };
    return res.redirect(`/student/projects/${project.ProjectCode}`);
  }
  if (!body || body.length > 5000) {
    req.session.flash = { type: 'error', msg: 'Message must contain 1–5000 characters.' };
    return res.redirect(`/student/projects/${project.ProjectCode}`);
  }

  await db.execute(`
    INSERT INTO Message (ProjectCode, SenderRole, SenderName, Body)
    VALUES (?, 'student', ?, ?)
  `, [project.ProjectCode, req.session.user.name, body]);
  res.redirect(`/student/projects/${project.ProjectCode}`);
}));

router.get('/projects/:code/edit', asyncHandler(async (req, res) => {
  const project = await getOwn(req);
  if (!project || project.ProjectStatus === 'Approved') {
    req.session.flash = { type: 'error', msg: 'Approved projects cannot be modified.' };
    return res.redirect('/student');
  }
  res.render('student/form', {
    title: 'Modify Project',
    action: `/student/projects/${project.ProjectCode}/edit`,
    p: project,
    options: await getOptions()
  });
}));

router.post('/projects/:code/edit', asyncHandler(async (req, res) => {
  const project = await getOwn(req);
  const body = req.body || {};
  if (!project || project.ProjectStatus === 'Approved') return res.redirect('/student');

  const options = await getOptions();
  const back = (message) => res.status(400).render('student/form', {
    title: 'Modify Project',
    action: `/student/projects/${project.ProjectCode}/edit`,
    p: toP(body),
    options,
    flash: { type: 'error', msg: message }
  });

  if (missing(body)) return back('Please fill all required fields.');
  if (clean(body.name).length > 200) return back('Project name cannot exceed 200 characters.');
  if (![...options].some((option) => option.OptionCode === clean(body.optionCode))) {
    return back('Choose a valid department option.');
  }
  if (await duplicate(body.name, body.optionCode, project.ProjectCode)) {
    return back('Another project already uses this title under the selected option.');
  }

  await db.execute(`
    UPDATE Project
    SET ProjectName = ?, ProjectProblems = ?, ProjectSolutions = ?,
        ProjectAbstract = ?, ProjectDissertation = ?, ProjectSourceCodes = ?,
        OptionCode = ?, ProjectStatus = 'Pending', SupervisorEmail = NULL
    WHERE ProjectCode = ? AND StudentRegNumber = ?
  `, [...fields(body), project.ProjectCode, req.session.user.id]);

  req.session.flash = { type: 'ok', msg: 'Project updated and returned to the pending review queue.' };
  res.redirect('/student');
}));

router.post('/projects/:code/delete', asyncHandler(async (req, res) => {
  const project = await getOwn(req);
  if (project && project.ProjectStatus !== 'Approved') {
    await db.execute(
      'DELETE FROM Project WHERE ProjectCode = ? AND StudentRegNumber = ?',
      [project.ProjectCode, req.session.user.id]
    );
    req.session.flash = { type: 'ok', msg: 'Project deleted.' };
  } else {
    req.session.flash = { type: 'error', msg: 'Approved projects cannot be deleted.' };
  }
  res.redirect('/student');
}));

module.exports = router;
