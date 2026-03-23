-- ─────────────────────────────────────────────────────────────────────────────
-- apexsinfo HRMS - MySQL Database Schema
-- Run: mysql -u root -p < schema.sql
-- ─────────────────────────────────────────────────────────────────────────────

CREATE DATABASE IF NOT EXISTS apexsinfo_hrms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE apexsinfo_hrms;

-- ─── Employees ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS employees (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  employee_id     VARCHAR(20) UNIQUE NOT NULL,          -- e.g. EMP001, ADM001
  full_name       VARCHAR(100) NOT NULL,
  email           VARCHAR(150) UNIQUE NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  role            ENUM('admin','employee') DEFAULT 'employee',
  department      VARCHAR(100),
  position        VARCHAR(100),
  phone           VARCHAR(20),
  location        VARCHAR(100),                          -- Office location
  join_date       DATE,
  avatar_url      VARCHAR(255),
  is_active       TINYINT(1) DEFAULT 1,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ─── Attendance ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS attendance (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  employee_id     INT NOT NULL,
  date            DATE NOT NULL,
  check_in        TIME,
  check_out       TIME,
  working_hours   DECIMAL(4,2),
  status          ENUM('present','absent','late','on-leave','weekend') DEFAULT 'absent',
  latitude        DECIMAL(10,7),
  longitude       DECIMAL(10,7),
  notes           TEXT,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  UNIQUE KEY uq_emp_date (employee_id, date)
);

-- ─── Leaves ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS leaves (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  employee_id     INT NOT NULL,
  leave_type      ENUM('Casual','Sick','Paid','Maternity','Paternity','Unpaid') NOT NULL,
  from_date       DATE NOT NULL,
  to_date         DATE NOT NULL,
  days            INT NOT NULL,
  reason          TEXT,
  status          ENUM('pending','approved','rejected','cancelled') DEFAULT 'pending',
  approved_by     INT,
  approved_date   DATE,
  remarks         TEXT,
  applied_date    DATE NOT NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  FOREIGN KEY (approved_by) REFERENCES employees(id) ON DELETE SET NULL
);

-- ─── Leave Balance ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS leave_balance (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  employee_id     INT NOT NULL,
  leave_type      ENUM('Casual','Sick','Paid','Maternity','Paternity','Unpaid') NOT NULL,
  year            INT NOT NULL,
  total           INT DEFAULT 0,
  used            INT DEFAULT 0,
  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  UNIQUE KEY uq_bal (employee_id, leave_type, year)
);

-- ─── Announcements ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS announcements (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  title           VARCHAR(255) NOT NULL,
  body            TEXT NOT NULL,
  priority        ENUM('low','medium','high') DEFAULT 'low',
  posted_by       INT NOT NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (posted_by) REFERENCES employees(id) ON DELETE CASCADE
);

-- ─── Notifications ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  employee_id     INT NOT NULL,
  type            VARCHAR(50) NOT NULL,
  title           VARCHAR(255) NOT NULL,
  message         TEXT,
  is_read         TINYINT(1) DEFAULT 0,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
);

-- ─── Indexes ──────────────────────────────────────────────────────────────────
CREATE INDEX idx_att_emp_date   ON attendance(employee_id, date);
CREATE INDEX idx_att_date       ON attendance(date);
CREATE INDEX idx_leaves_emp     ON leaves(employee_id, status);
CREATE INDEX idx_leaves_dates   ON leaves(from_date, to_date);
CREATE INDEX idx_notif_emp      ON notifications(employee_id, is_read);

-- ─────────────────────────────────────────────────────────────────────────────
-- SEED DATA
-- ─────────────────────────────────────────────────────────────────────────────

-- Admin: admin123
INSERT INTO employees (employee_id,full_name,email,password_hash,role,department,position,phone,location,join_date) VALUES
('ADM001','Sarah Mitchell','admin@apexsinfo.com','$2a$10$rP3a8TqFxXjvN0YkBQzlOeTqbsEa6Ff2IXOmFJrC3JBm2VOz5TqZa','admin','Management','HR Director','+91 98765 43210','New Delhi HQ','2020-01-15');

-- Employees: emp123
INSERT INTO employees (employee_id,full_name,email,password_hash,role,department,position,phone,location,join_date) VALUES
('EMP001','Arjun Sharma','arjun@apexsinfo.com','$2a$10$ZF5N8zxL5mNYRqkKb2tMqOeGwHfJzQbDVCaS9PJLnm3Vq7vQKPRqS','employee','Engineering','Senior Developer','+91 99876 54321','New Delhi HQ','2021-03-10'),
('EMP002','Priya Patel','priya@apexsinfo.com','$2a$10$ZF5N8zxL5mNYRqkKb2tMqOeGwHfJzQbDVCaS9PJLnm3Vq7vQKPRqS','employee','Design','UI/UX Designer','+91 97654 32198','Mumbai Office','2021-06-22'),
('EMP003','Rahul Verma','rahul@apexsinfo.com','$2a$10$ZF5N8zxL5mNYRqkKb2tMqOeGwHfJzQbDVCaS9PJLnm3Vq7vQKPRqS','employee','Marketing','Marketing Lead','+91 96543 21987','Bangalore Office','2022-01-05'),
('EMP004','Ananya Singh','ananya@apexsinfo.com','$2a$10$ZF5N8zxL5mNYRqkKb2tMqOeGwHfJzQbDVCaS9PJLnm3Vq7vQKPRqS','employee','Engineering','Backend Developer','+91 95432 10876','New Delhi HQ','2022-04-18'),
('EMP005','Vikram Nair','vikram@apexsinfo.com','$2a$10$ZF5N8zxL5mNYRqkKb2tMqOeGwHfJzQbDVCaS9PJLnm3Vq7vQKPRqS','employee','Finance','Financial Analyst','+91 94321 09765','Mumbai Office','2021-11-30');

-- Leave Balances (2026)
INSERT INTO leave_balance (employee_id,leave_type,year,total,used) VALUES
(2,'Casual',2026,12,2),(2,'Sick',2026,10,1),(2,'Paid',2026,20,5),
(3,'Casual',2026,12,0),(3,'Sick',2026,10,1),(3,'Paid',2026,20,0),
(4,'Casual',2026,12,0),(4,'Sick',2026,10,0),(4,'Paid',2026,20,3),
(5,'Casual',2026,12,1),(5,'Sick',2026,10,2),(5,'Paid',2026,20,1),
(6,'Casual',2026,12,0),(6,'Sick',2026,10,0),(6,'Paid',2026,20,2);

-- Sample Attendance
INSERT INTO attendance (employee_id,date,check_in,check_out,working_hours,status,latitude,longitude) VALUES
(2,'2026-03-22','09:05','18:32',9.45,'present',28.6139,77.2090),
(2,'2026-03-21','09:12','18:15',9.05,'present',28.6139,77.2090),
(2,'2026-03-20','09:30','18:00',8.50,'late',28.6139,77.2090),
(2,'2026-03-19',NULL,NULL,0,'absent',NULL,NULL),
(2,'2026-03-18','08:55','18:00',9.08,'present',28.6139,77.2090),
(3,'2026-03-22','09:20','18:10',8.83,'present',19.0760,72.8777),
(5,'2026-03-22','10:05','18:00',7.92,'late',19.0760,72.8777);

-- Sample Leaves
INSERT INTO leaves (employee_id,leave_type,from_date,to_date,days,reason,status,applied_date) VALUES
(2,'Casual','2026-03-25','2026-03-26',2,'Family function','pending','2026-03-22'),
(3,'Sick','2026-03-19','2026-03-19',1,'Medical appointment','approved','2026-03-18'),
(4,'Paid','2026-03-22','2026-03-22',1,'Personal work','approved','2026-03-20'),
(5,'Sick','2026-03-28','2026-03-29',2,'Not feeling well','pending','2026-03-22'),
(6,'Casual','2026-04-01','2026-04-02',2,'Travel','rejected','2026-03-21');

-- Announcements
INSERT INTO announcements (title,body,priority,posted_by) VALUES
('Office Closed - Holi','The office will remain closed on March 25 for Holi celebrations. Enjoy the festival!','high',1),
('Q1 Performance Review','Q1 performance reviews are scheduled for April 1-5. Please complete your self-assessment by March 30.','medium',1),
('New Health Insurance Policy','Updated health insurance benefits are now active. Review the new policy on the HR portal.','low',1);
