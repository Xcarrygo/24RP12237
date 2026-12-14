require('dotenv').config();

const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const path = require('path');
const db = require('./config/db');
const asyncHandler = require('./middleware/asyncHandler');

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
const sessionSecret = process.env.SESSION_SECRET || (isProduction ? '' : crypto.randomBytes(32).toString('hex'));

if (!sessionSecret) {
  throw new Error('SESSION_SECRET must be set in the .env file before running in production.');
}

if (isProduction) app.set('trust proxy', 1);

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor/bootstrap', express.static(path.join(__dirname, 'node_modules/bootstrap/dist')));
app.use('/vendor/icons', express.static(path.join(__dirname, 'node_modules/bootstrap-icons/font')));

app.use(session({
  name: 'fyp.sid',
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    maxAge: 8 * 60 * 60 * 1000
  }
}));

app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.currentPath = req.path;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
});

app.get('/', asyncHandler(async (req, res) => {
  if (req.session.user) return res.redirect('/' + req.session.user.role);

  const [[projectRow]] = await db.query(
    "SELECT COUNT(*) AS count FROM Project WHERE ProjectStatus='Approved'"
  );
  const [[studentRow]] = await db.query('SELECT COUNT(*) AS count FROM Student');
  const [[supervisorRow]] = await db.query('SELECT COUNT(*) AS count FROM Supervisor');

  res.render('index', {
    stats: {
      projects: projectRow.count,
      students: studentRow.count,
      supervisors: supervisorRow.count
    }
  });
}));

app.use('/', require('./routes/auth'));
app.use('/student', require('./routes/student'));
app.use('/supervisor', require('./routes/supervisor'));
app.use('/admin', require('./routes/admin'));

app.use((req, res) => res.status(404).send('Page not found'));

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).send('Something went wrong. Please try again or contact the system administrator.');
});

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`RP/FYP Portal running on http://localhost:${PORT}`);
  if (!process.env.SESSION_SECRET && !isProduction) {
    console.warn('SESSION_SECRET is not set. A temporary development secret is being used; sessions reset after restart.');
  }
});
