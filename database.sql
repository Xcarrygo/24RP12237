CREATE DATABASE IF NOT EXISTS FYP
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE FYP;

CREATE TABLE IF NOT EXISTS Student (
  StudentRegNumber   VARCHAR(30) PRIMARY KEY,
  StudentFirstName   VARCHAR(60) NOT NULL,
  StudentLastName    VARCHAR(60) NOT NULL,
  StudentGender      VARCHAR(10) NOT NULL,
  StudentEmail       VARCHAR(120) NOT NULL UNIQUE,
  StudentPhoneNumber VARCHAR(20) NOT NULL UNIQUE,
  StudentPassword    VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `Option` (
  OptionCode VARCHAR(20) PRIMARY KEY,
  OptionName VARCHAR(120) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Department (
  DepartmentCode VARCHAR(20) PRIMARY KEY,
  DepartmentName VARCHAR(120) NOT NULL,
  OptionCode VARCHAR(20) NOT NULL UNIQUE,
  CONSTRAINT fk_department_option
    FOREIGN KEY (OptionCode) REFERENCES `Option`(OptionCode)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Supervisor (
  SupervisorEmail VARCHAR(120) PRIMARY KEY,
  SupervisorFirstName VARCHAR(60) NOT NULL,
  SupervisorLastName VARCHAR(60) NOT NULL,
  SupervisorPhoneNumber VARCHAR(20),
  SupervisorPassword VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Project (
  ProjectCode VARCHAR(30) PRIMARY KEY,
  ProjectName VARCHAR(200) NOT NULL,
  ProjectProblems TEXT NOT NULL,
  ProjectSolutions TEXT NOT NULL,
  ProjectAbstract TEXT NOT NULL,
  ProjectDissertation VARCHAR(500),
  ProjectSourceCodes VARCHAR(500),
  OptionCode VARCHAR(20) NOT NULL,
  StudentRegNumber VARCHAR(30) NOT NULL,
  SupervisorEmail VARCHAR(120) NULL,
  ProjectStatus ENUM('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
  CreatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_project_option
    FOREIGN KEY (OptionCode) REFERENCES `Option`(OptionCode)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_project_student
    FOREIGN KEY (StudentRegNumber) REFERENCES Student(StudentRegNumber)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_project_supervisor
    FOREIGN KEY (SupervisorEmail) REFERENCES Supervisor(SupervisorEmail)
    ON UPDATE CASCADE ON DELETE SET NULL,
  INDEX idx_project_student (StudentRegNumber),
  INDEX idx_project_supervisor (SupervisorEmail),
  INDEX idx_project_status (ProjectStatus)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS Message (
  MessageId INT AUTO_INCREMENT PRIMARY KEY,
  ProjectCode VARCHAR(30) NOT NULL,
  SenderRole ENUM('student','supervisor') NOT NULL,
  SenderName VARCHAR(120) NOT NULL,
  Body TEXT NOT NULL,
  CreatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_message_project
    FOREIGN KEY (ProjectCode) REFERENCES Project(ProjectCode)
    ON UPDATE CASCADE ON DELETE CASCADE,
  INDEX idx_message_project_created (ProjectCode, CreatedAt)
) ENGINE=InnoDB;

INSERT IGNORE INTO `Option` (OptionCode, OptionName) VALUES
 ('AGR-CP','Crop production'),
 ('AGR-FP','Food processing'),
 ('AGR-IDT','Irrigation and drainage technology'),
 ('CIV-CT','Construction technology'),
 ('CIV-HT','Highway technology'),
 ('CIV-WS','Water and sanitation'),
 ('HOS-CA','Culinary arts'),
 ('HOS-FB','Food and beverages'),
 ('HOS-RD','Room division'),
 ('ICT-IT','Information Technology'),
 ('ICT-EC','E-Commerce'),
 ('EEE-EA','Electrical automation technology'),
 ('EEE-ET','Electrical technology');

INSERT IGNORE INTO Department (DepartmentCode, DepartmentName, OptionCode) VALUES
 ('AGR-01','Agriculture','AGR-CP'),
 ('AGR-02','Agriculture','AGR-FP'),
 ('AGR-03','Agriculture','AGR-IDT'),
 ('CIV-01','Civil Engineering','CIV-CT'),
 ('CIV-02','Civil Engineering','CIV-HT'),
 ('CIV-03','Civil Engineering','CIV-WS'),
 ('HOS-01','Hospitality','HOS-CA'),
 ('HOS-02','Hospitality','HOS-FB'),
 ('HOS-03','Hospitality','HOS-RD'),
 ('ICT-01','ICT','ICT-IT'),
 ('ICT-02','ICT','ICT-EC'),
 ('EEE-01','EEE','EEE-EA'),
 ('EEE-02','EEE','EEE-ET');
