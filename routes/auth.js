const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const asyncHandler = require('../middleware/asyncHandler');

const clean = (value) => typeof value === 'string' ? value.trim() : '';

function regenerateSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.user = user;
      req.session.save((saveErr) => saveErr ? reject(saveErr) : resolve());
    });
  });
}

router.get('/register', (req, res) => res.render('register', { f: {} }));

router.post('/register', asyncHandler(async (req, res) => {
  const f = req.body || {};
  const regNumber = clean(f.regNumber).toUpperCase();
  const firstName = clean(f.firstName);
  const lastName = clean(f.lastName);
  const gender = clean(f.gender);
  const email = clean(f.email).toLowerCase();
  const phone = clean(f.phone);
  const password = typeof f.password === 'string' ? f.password : '';
  const confirm = typeof f.confirm === 'string' ? f.confirm : '';

  const bad = (msg) => res.status(400).render('register', {
    f: { ...f, regNumber, firstName, lastName, email, phone },
    flash: { type: 'error', msg }
  });

  if (!regNumber || !firstName || !lastName || !gender || !email || !phone || !password || !confirm) {
    return bad('All fields are required.');
  }
  if (regNumber.length > 30) return bad('Registration number is too long.');
  if (firstName.length > 60 || lastName.length > 60) return bad('Names must not exceed 60 characters.');
  if (!['Male', 'Female'].includes(gender)) return bad('Please select a valid gender.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad('Enter a valid email address.');
  if (email.length > 120) return bad('Email address is too long.');
  if (phone.length > 20) return bad('Phone number must not exceed 20 characters.');
  if (password.length < 8) return bad('Password must be at least 8 characters.');
  if (password !== confirm) return bad('Passwords do not match.');

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    await db.execute(`
      INSERT INTO Student
        (StudentRegNumber, StudentFirstName, StudentLastName, StudentGender,
         StudentEmail, StudentPhoneNumber, StudentPassword)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [regNumber, firstName, lastName, gender, email, phone, passwordHash]);

    req.session.flash = { type: 'ok', msg: 'Your account has been created. You can now log in.' };
    return res.redirect('/login');
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return bad('The registration number, email address or phone number is already registered.');
    }
    throw error;
  }
}));

router.get('/login', (req, res) => res.render('login'));

router.post('/login', asyncHandler(async (req, res) => {
  const role = clean(req.body.role);
  const id = clean(req.body.id);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  let user = null;

  if (!id || !password) {
    req.session.flash = { type: 'error', msg: 'Enter your login ID and password.' };
    return res.redirect('/login');
  }

  if (role === 'admin') {
    const adminUser = process.env.ADMIN_USER || '';
    const adminPass = process.env.ADMIN_PASS || '';
    if (adminUser && adminPass && id === adminUser && password === adminPass) {
      user = { role: 'admin', id: adminUser, name: 'Program Administrator' };
    }
  } else if (role === 'supervisor') {
    const [rows] = await db.execute(
      'SELECT * FROM Supervisor WHERE SupervisorEmail = ?',
      [id.toLowerCase()]
    );
    const supervisor = rows[0];
    if (supervisor && supervisor.SupervisorPassword &&
        await bcrypt.compare(password, supervisor.SupervisorPassword)) {
      user = {
        role: 'supervisor',
        id: supervisor.SupervisorEmail,
        name: `${supervisor.SupervisorFirstName} ${supervisor.SupervisorLastName}`
      };
    }
  } else if (role === 'student') {
    const [rows] = await db.execute(
      'SELECT * FROM Student WHERE StudentRegNumber = ?',
      [id.toUpperCase()]
    );
    const student = rows[0];
    if (student && await bcrypt.compare(password, student.StudentPassword)) {
      user = {
        role: 'student',
        id: student.StudentRegNumber,
        name: `${student.StudentFirstName} ${student.StudentLastName}`
      };
    }
  }

  if (!user) {
    req.session.flash = { type: 'error', msg: 'Invalid login details.' };
    return res.redirect('/login');
  }

  await regenerateSession(req, user);
  return res.redirect('/' + user.role);
}));

router.get('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('fyp.sid');
    res.redirect('/login');
  });
});

module.exports = router;
