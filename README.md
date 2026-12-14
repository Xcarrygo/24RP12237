# RP/FYP Portal — corrected project

A Node.js, Express, EJS and MySQL portal for students, supervisors and the Program administrator.

## Important changes in this version

- One supervisor can supervise many projects and students. The supervisor relationship is stored on `Project.SupervisorEmail`.
- Project approval and supervisor assignment happen in one MySQL transaction. The project and supervisor must both exist.
- Rejecting a project clears its supervisor assignment.
- The old `Option.StudentRegNumber` relationship is removed. Students select an option on their own project record.
- Project codes use cryptographically random values instead of timestamps.
- Student self-registration is open: students enter their registration number, name, gender, email, phone number and password. There is no official-student-list check and no email OTP.
- Duplicate registration numbers, email addresses and phone numbers are rejected by database uniqueness constraints.
- Async route errors are forwarded to a central Express error handler.
- Login regenerates the session ID, and session cookies use HTTP-only and SameSite settings.
- Project conversations remain separated by `ProjectCode` and are only accessible to the student who owns the project and the supervisor assigned to it.

## Requirements

- Node.js 18 or newer
- MySQL 8.0+ (or a compatible MySQL/MariaDB version supporting InnoDB and foreign keys)
- npm

## Fresh installation

1. Extract the project folder.
2. Create the database and tables by importing `database.sql` using phpMyAdmin, MySQL Workbench, or the MySQL command line:

   ```bash
   mysql -u root -p < database.sql
   ```

3. Copy `.env.example` to `.env` and enter your database and administrator credentials:

   ```bash
   # Windows Command Prompt
   copy .env.example .env

   # Windows PowerShell
   Copy-Item .env.example .env
   ```

   Set a long, private `SESSION_SECRET`. Change `ADMIN_PASS` to a strong password. Do not share `.env`.

4. Install dependencies:

   ```bash
   npm install
   ```

5. Start the application:

   ```bash
   npm start
   ```

6. Open `http://localhost:3000` (or the port configured in `.env`).

## Existing database upgrade

If you already have the old FYP database, **do not import the new `database.sql` over the existing tables**.

1. Back up your current FYP database from phpMyAdmin first.
2. Before migrating, check whether more than one old supervisor points to the same project:

   ```sql
   SELECT ProjectCode, COUNT(*) AS SupervisorCount
   FROM Supervisor
   WHERE ProjectCode IS NOT NULL
   GROUP BY ProjectCode
   HAVING COUNT(*) > 1;
   ```

   If this returns rows, decide which supervisor should remain assigned to each affected project before migration; a project can have only one supervisor in the corrected model.
3. For the original database schema in the supplied ZIP, run `migrations/001_fix_existing_fyp_database.sql` once. It transfers existing supervisor assignments from `Supervisor.ProjectCode` into `Project.SupervisorEmail`, removes the old column and removes `Option.StudentRegNumber`.
4. If the earlier corrected package was already installed and created an `EligibleStudent` table, run `migrations/002_remove_eligible_student_verification.sql` once. This drops that table. If the table does not exist, this migration is harmless.
5. If the migration's unique `Department.OptionCode` constraint reports duplicates, review those rows and keep one correct department row per option before rerunning that statement. Do not delete department data without checking it.
6. Restart the application. Students can register through the normal registration page.

The `001` migration is intended for the original schema in the supplied ZIP and is a one-time migration. Do not run it against a fresh database created from the new `database.sql`. If you already ran it successfully, do not run it again; only use migration `002` if the old eligibility table exists.

## Student registration

Student self-registration is open. The system validates required fields, email format, gender selection, password length and password confirmation. It hashes passwords and relies on the database's unique constraints to prevent duplicate registration numbers, emails and phone numbers. It does not verify a student's identity against an institutional roster and does not send email OTP codes.

## Main routes

- `/register` — student self-registration
- `/login` — role-based login
- `/student` — student's projects
- `/student/projects/new` — submit a proposal
- `/supervisor` — all projects assigned to the logged-in supervisor
- `/supervisor/projects/:code` — one project and its conversation
- `/admin` — review proposals, approve/reassign supervisors, reject projects and add supervisors
- `/admin/supervisors` — supervisors with their project counts
- `/admin/students` — registered students

## Data relationship

- One Student can submit multiple projects.
- Each Project belongs to one Student.
- Each Project can have zero or one Supervisor.
- One Supervisor can be assigned to many Projects and therefore many Students.
- Messages belong to a Project, keeping each student-supervisor conversation separate.

## Testing checklist

1. Register a student account using the registration form; confirm the account is created.
2. Try to register the same registration number, email or phone again; confirm the duplicate is rejected.
3. Log in with the newly created student account.
4. Add one supervisor as administrator.
5. Submit two or more projects from different student accounts.
6. Approve both projects and select the same supervisor.
7. Log in as that supervisor; confirm all assigned projects appear.
8. Open each project and send messages; confirm conversations stay separate.
9. Reject one project; confirm it disappears from the supervisor's project list and `Project.SupervisorEmail` becomes `NULL`.
10. Reassign an approved project to another supervisor; confirm the new supervisor sees it and the previous supervisor no longer does.

## Operational notes

- `.env` contains secrets and is excluded from the supplied ZIP. Create it from `.env.example`.
- Dependencies are listed in `package.json` and `package-lock.json`; run `npm install` to restore or update them when needed.
- Express's default in-memory session store is suitable for local coursework demonstrations only. Use a persistent session store for production deployment.
- Use HTTPS and a secure production session secret when deploying outside localhost.
