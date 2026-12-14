const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');

router.use(requireRole('admin'));
const clean = (value) => typeof value === 'string' ? value.trim() : '';

router.get('/', asyncHandler(async (req, res) => {
  const [projects] = await db.query(`
    SELECT p.*, o.OptionName,
      CONCAT(st.StudentFirstName, ' ', st.StudentLastName) AS StudentName,
      CONCAT(s.SupervisorFirstName, ' ', s.SupervisorLastName) AS SupervisorName
    FROM Project p
    JOIN \`Option\` o ON o.OptionCode = p.OptionCode
    JOIN Student st ON st.StudentRegNumber = p.StudentRegNumber
    LEFT JOIN Supervisor s ON s.SupervisorEmail = p.SupervisorEmail
    ORDER BY p.CreatedAt DESC
  `);
  const [supervisors] = await db.query(
    'SELECT SupervisorEmail, SupervisorFirstName, SupervisorLastName FROM Supervisor ORDER BY SupervisorFirstName, SupervisorLastName'
  );
  res.render('admin/dashboard', { projects, supervisors });
}));

router.get('/students', asyncHandler(async (req, res) => {
  const [students] = await db.query(`
    SELECT s.*,
      (SELECT COUNT(*) FROM Project p WHERE p.StudentRegNumber = s.StudentRegNumber) AS ProjectCount
    FROM Student s
    ORDER BY s.StudentFirstName, s.StudentLastName
  `);
  res.render('admin/students', { students });
}));

router.get('/supervisors', asyncHandler(async (req, res) => {
  const [supervisors] = await db.query(`
    SELECT s.SupervisorEmail, s.SupervisorFirstName, s.SupervisorLastName,
      s.SupervisorPhoneNumber,
      COUNT(p.ProjectCode) AS ProjectCount,
      GROUP_CONCAT(p.ProjectName ORDER BY p.CreatedAt SEPARATOR ', ') AS ProjectNames
    FROM Supervisor s
    LEFT JOIN Project p ON p.SupervisorEmail = s.SupervisorEmail
    GROUP BY s.SupervisorEmail, s.SupervisorFirstName, s.SupervisorLastName, s.SupervisorPhoneNumber
    ORDER BY s.SupervisorFirstName, s.SupervisorLastName
  `);
  res.render('admin/supervisors', { supervisors });
}));

router.get('/projects', asyncHandler(async (req, res) => {
  const [projects] = await db.query(`
    SELECT p.*, o.OptionName, d.DepartmentName,
      CONCAT(st.StudentFirstName, ' ', st.StudentLastName) AS StudentName,
      CONCAT(s.SupervisorFirstName, ' ', s.SupervisorLastName) AS SupervisorName
    FROM Project p
    JOIN \`Option\` o ON o.OptionCode = p.OptionCode
    LEFT JOIN Department d ON d.OptionCode = o.OptionCode
    JOIN Student st ON st.StudentRegNumber = p.StudentRegNumber
    LEFT JOIN Supervisor s ON s.SupervisorEmail = p.SupervisorEmail
    ORDER BY p.CreatedAt DESC
  `);
  res.render('admin/projects', { projects });
}));

router.post('/projects/:code/approve', asyncHandler(async (req, res) => {
  const supervisorEmail = clean(req.body.supervisorEmail).toLowerCase();
  if (!supervisorEmail) {
    req.session.flash = { type: 'error', msg: 'Choose a supervisor.' };
    return res.redirect('/admin');
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [projects] = await conn.execute(
      'SELECT ProjectCode, ProjectStatus FROM Project WHERE ProjectCode = ? FOR UPDATE',
      [req.params.code]
    );
    if (!projects.length) {
      await conn.rollback();
      req.session.flash = { type: 'error', msg: 'Project not found.' };
      return res.redirect('/admin');
    }

    const [supervisors] = await conn.execute(
      'SELECT SupervisorEmail FROM Supervisor WHERE SupervisorEmail = ? FOR UPDATE',
      [supervisorEmail]
    );
    if (!supervisors.length) {
      await conn.rollback();
      req.session.flash = { type: 'error', msg: 'The selected supervisor does not exist.' };
      return res.redirect('/admin');
    }

    await conn.execute(`
      UPDATE Project
      SET ProjectStatus = 'Approved', SupervisorEmail = ?
      WHERE ProjectCode = ?
    `, [supervisorEmail, req.params.code]);
    await conn.commit();

    req.session.flash = {
      type: 'ok',
      msg: projects[0].ProjectStatus === 'Approved'
        ? 'Supervisor assignment updated successfully.'
        : 'Project approved and supervisor assigned successfully.'
    };
    return res.redirect('/admin');
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}));

router.post('/projects/:code/reject', asyncHandler(async (req, res) => {
  const [result] = await db.execute(`
    UPDATE Project
    SET ProjectStatus = 'Rejected', SupervisorEmail = NULL
    WHERE ProjectCode = ?
  `, [req.params.code]);
  req.session.flash = result.affectedRows
    ? { type: 'ok', msg: 'Project rejected and supervisor assignment cleared.' }
    : { type: 'error', msg: 'Project not found.' };
  res.redirect('/admin');
}));

router.post('/projects/:code/delete', asyncHandler(async (req, res) => {
  const [result] = await db.execute(
    'DELETE FROM Project WHERE ProjectCode = ?',
    [req.params.code]
  );
  req.session.flash = result.affectedRows
    ? { type: 'ok', msg: 'Project and its project messages were deleted.' }
    : { type: 'error', msg: 'Project not found.' };
  res.redirect('/admin');
}));

router.post('/supervisors', asyncHandler(async (req, res) => {
  const firstName = clean(req.body.firstName);
  const lastName = clean(req.body.lastName);
  const email = clean(req.body.email).toLowerCase();
  const phone = clean(req.body.phone);
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  if (!firstName || !lastName || !email || !password) {
    req.session.flash = { type: 'error', msg: 'Fill all required supervisor fields.' };
    return res.redirect('/admin');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    req.session.flash = { type: 'error', msg: 'Enter a valid supervisor email address.' };
    return res.redirect('/admin');
  }
  if (password.length < 8) {
    req.session.flash = { type: 'error', msg: 'Supervisor password must be at least 8 characters.' };
    return res.redirect('/admin');
  }

  try {
    await db.execute(`
      INSERT INTO Supervisor
        (SupervisorEmail, SupervisorFirstName, SupervisorLastName,
         SupervisorPhoneNumber, SupervisorPassword)
      VALUES (?, ?, ?, ?, ?)
    `, [email, firstName, lastName, phone || null, await bcrypt.hash(password, 12)]);
    req.session.flash = { type: 'ok', msg: 'Supervisor account created successfully.' };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      req.session.flash = { type: 'error', msg: 'A supervisor with this email already exists.' };
    } else {
      throw error;
    }
  }
  res.redirect('/admin');
}));

module.exports = router;
