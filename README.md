Final Year Project (FYP) Management System

A web-based system for managing final-year student projects. It provides separate working areas for students, supervisors, and administrators, helping users manage project submissions, supervisor assignments, approvals, and project communication in one place.

Project: Final Year Project (FYP) Management System

Backend: Node.js and Express.js

Templates: EJS

Database: MySQL / MariaDB


1. Main Features

Student
- Create a student account and sign in.
- Submit and manage the project information made available to the student.
- View the status of a submitted project and its assigned supervisor.
- Communicate with the assigned supervisor through the project conversation area.

Supervisor
- Sign in to the supervisor account.
- View all projects assigned to that supervisor.
- Review the students and project information associated with each assigned project.
- Communicate with students through the relevant project conversation.

Administrator
- Sign in to the administration area.
- Manage project and supervisor records.
- Review project submissions and approve or reject them.
- Assign or reassign supervisors to projects.
- View project information and its approval or assignment status.
Supervisor assignment rule: A supervisor can supervise multiple projects. Each project can have one assigned supervisor at a time. A project can remain unassigned until an administrator assigns a supervisor.
2. Technology Used
- Node.js – runs the application server.
- Express.js – handles routes and HTTP requests.
- EJS – renders dynamic pages on the server.
- MySQL / MariaDB – stores application data.
- HTML, CSS and JavaScript – provide the user interface and browser-side behavior.
3. Requirements
Install the following before running the project:
- Node.js (a current supported LTS version).
- npm (included with Node.js).
- MySQL or MariaDB. XAMPP can be used to run the database locally.
- A web browser.
phpMyAdmin is optional; it can be used to create and import the database through a graphical interface.
4. Installation
- Open a terminal or command prompt in the project root folder — the folder that contains package.json.
- Install the project dependencies:
   npm install
- Make sure the MySQL or MariaDB service is running.
5. Database Setup
- Open phpMyAdmin or your preferred MySQL client.
- Create the database using the database name expected by the project configuration.
- Import the supplied database.sql file into that database.
- Check that the tables were created successfully.
- Confirm that the database connection settings in .env match your local MySQL or MariaDB configuration.

The current project code expects the Project table to contain a nullable SupervisorEmail column that references Supervisor.SupervisorEmail. If your database reports an error such as Unknown column 'p.SupervisorEmail' in 'on clause', the database schema is older than the code. Add the column using the same data type and length as Supervisor.SupervisorEmail, then add the foreign key if it is not already present. Do not guess the column type or add a duplicate constraint.

For example, first inspect the columns:
SHOW COLUMNS FROM Project;
SHOW COLUMNS FROM Supervisor;
Before changing an existing database, make a backup and check for existing supervisor assignments and constraints.
6. Environment Configuration
The project uses environment configuration for local settings. In the project root:
1. Copy .env.example to a new file named .env.
2. Open .env and enter the values for your computer.
3. Use the exact variable names already provided in .env.example.
4. Make sure the database name, MySQL username, password, and host match your database setup.
5. Keep .env private. Do not upload it to a public repository or share real passwords and secret keys.
Example terminal commands:

Windows Command Prompt
copy .env.example .env
PowerShell
Copy-Item .env.example .env
Do not replace the variable names in .env.example with different names; the application reads the names defined by the project.

7. Run the Application

   
From the project root folder, run:
npm start
If the project does not start with that command, check the scripts section in package.json and use the start command defined there.

When the server starts successfully, open the local address and port shown in the terminal. Use the configured port; do not assume it is always the same on every computer.

To stop the server, press Ctrl + C in the terminal.

8. Typical System Workflow

- A student creates an account and signs in.
-  The student submits project information through the student area.
-  The administrator reviews the submitted project.
- The administrator approves or rejects the project. When approving, the administrator can assign a supervisor.
- A supervisor signs in and views the projects assigned to them. One supervisor may have several assigned projects.
- The student and supervisor communicate in the conversation for the relevant project.
- The administrator can reassign a supervisor when required.
- Project Structure

  
The project is organized into separate application areas. The main folders and files include:
- server.js – application entry point and server startup.
- config/ – database connection configuration.
- middleware/ – authentication and request middleware.
- routes/ – route handlers for authentication, students, supervisors, and administrators.
- views/ – EJS pages and shared page components.
- public/ – CSS, browser-side JavaScript, and other static assets.
- database.sql – database schema and initial database setup.
- migrations/ – SQL changes used when updating an existing database.
- package.json – project metadata, dependencies, and available scripts.
- .env.example – template for local environment configuration.
Some folders may contain additional files and subfolders.
10. Troubleshooting
Problem	What to check
npm is not recognized	Install Node.js and reopen the terminal.
Database connection failed	Confirm that MySQL/MariaDB is running and that .env contains the correct connection values.
Unknown database	Create the database or correct the database name in .env.
ER_BAD_FIELD_ERROR / unknown column	The database schema does not match the current application code. Back up the database and apply the required schema update.
Foreign key constraint error	Check that the referenced column exists, has a matching data type, and is indexed as a primary or unique key. Check existing records before adding the constraint.
Login does not work	Confirm the account exists, use the correct role/login page, and check that the database contains the expected account record.
Page not found	Confirm the server is running and open the correct local URL and port displayed in the terminal.


When troubleshooting, read the first database or application error in the terminal. Later stack-trace lines often show where the error passed through the application, rather than the original cause.

11. Security and Data Protection
- Use strong passwords for administrator and supervisor accounts.
- Keep database credentials and secret keys in .env and do not share them publicly.
- Do not expose the database directly to the public internet.
- Back up the database before importing SQL files or changing table structures.
- Use the application's role-based access: students, supervisors, and administrators should only use the functions intended for their roles.
- Do not commit .env or real credentials to source control.
12. Notes
- This application uses normal student account registration. 
- The database schema must match the application code. When moving the project to another computer, install dependencies, configure .env, and prepare the database before starting the server.
- Running npm install recreates the required dependencies from package.json and package-lock.json.
