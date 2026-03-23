// ─────────────────────────────────────────────────────────────────────────────
// apexsinfo HRMS - Backend Server (Node.js + Express + MySQL + JWT)
// ─────────────────────────────────────────────────────────────────────────────

const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'apexsinfo_secret_key_2026';

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000', credentials: true }));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ─── Database Pool ────────────────────────────────────────────────────────────
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'apexsinfo_hrms',
  waitForConnections: true,
  connectionLimit: 10,
});

// ─── File Upload Config ───────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, 'uploads/avatars');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => cb(null, `${req.user.id}_${Date.now()}${path.extname(file.originalname)}`),
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// ─── Auth Middleware ──────────────────────────────────────────────────────────
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  next();
}

// ─── ROUTES ───────────────────────────────────────────────────────────────────

// ── Auth ──────────────────────────────────────────────────────────────────────

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  const { identifier, password } = req.body;
  try {
    const [rows] = await pool.query(
      'SELECT * FROM employees WHERE (employee_id = ? OR email = ?) AND is_active = 1',
      [identifier, identifier]
    );
    if (!rows.length) return res.status(401).json({ error: 'Invalid credentials' });
    const user = rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, employee_id: user.employee_id, role: user.role, name: user.full_name }, JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, user: { id: user.id, employee_id: user.employee_id, name: user.full_name, email: user.email, role: user.role, dept: user.department, position: user.position, avatar_url: user.avatar_url } });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/auth/forgot-password
app.post('/api/auth/forgot-password', async (req, res) => {
  const { email } = req.body;
  // In production: send email with reset link
  res.json({ message: 'If this email exists, a reset link has been sent.' });
});

// POST /api/auth/change-password
app.post('/api/auth/change-password', authMiddleware, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  try {
    const [rows] = await pool.query('SELECT password_hash FROM employees WHERE id = ?', [req.user.id]);
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    const valid = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!valid) return res.status(400).json({ error: 'Current password is incorrect' });
    const hash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE employees SET password_hash = ? WHERE id = ?', [hash, req.user.id]);
    res.json({ message: 'Password updated successfully' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Employees ─────────────────────────────────────────────────────────────────

// GET /api/employees
app.get('/api/employees', authMiddleware, async (req, res) => {
  try {
    const { search, dept, page = 1, limit = 20 } = req.query;
    let query = 'SELECT id, employee_id, full_name, email, department, position, phone, location, join_date, role, is_active, avatar_url FROM employees WHERE 1=1';
    const params = [];
    if (search) { query += ' AND (full_name LIKE ? OR employee_id LIKE ? OR email LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
    if (dept) { query += ' AND department = ?'; params.push(dept); }
    query += ' ORDER BY full_name LIMIT ? OFFSET ?';
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/employees/:id
app.get('/api/employees/:id', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, employee_id, full_name, email, department, position, phone, location, join_date, role, is_active, avatar_url FROM employees WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Employee not found' });
    res.json(rows[0]);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/employees (Admin)
app.post('/api/employees', authMiddleware, adminOnly, async (req, res) => {
  const { full_name, email, department, position, phone, location, role = 'employee' } = req.body;
  try {
    const [last] = await pool.query("SELECT employee_id FROM employees ORDER BY id DESC LIMIT 1");
    const lastNum = last.length ? parseInt(last[0].employee_id.replace(/\D/g, '')) : 0;
    const employee_id = `EMP${String(lastNum + 1).padStart(3, '0')}`;
    const password_hash = await bcrypt.hash('Welcome@123', 10);
    const [result] = await pool.query(
      'INSERT INTO employees (employee_id, full_name, email, department, position, phone, location, role, password_hash, join_date) VALUES (?,?,?,?,?,?,?,?,?, CURDATE())',
      [employee_id, full_name, email, department, position, phone, location, role, password_hash]
    );
    res.status(201).json({ id: result.insertId, employee_id, message: 'Employee created. Default password: Welcome@123' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/employees/:id (Admin or self)
app.put('/api/employees/:id', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin' && req.user.id !== parseInt(req.params.id)) return res.status(403).json({ error: 'Forbidden' });
  const { full_name, email, department, position, phone, location } = req.body;
  try {
    await pool.query('UPDATE employees SET full_name=?, email=?, department=?, position=?, phone=?, location=? WHERE id=?', [full_name, email, department, position, phone, location, req.params.id]);
    res.json({ message: 'Employee updated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/employees/:id (Admin)
app.delete('/api/employees/:id', authMiddleware, adminOnly, async (req, res) => {
  try {
    await pool.query('UPDATE employees SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ message: 'Employee deactivated' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/employees/:id/avatar
app.post('/api/employees/:id/avatar', authMiddleware, upload.single('avatar'), async (req, res) => {
  if (req.user.role !== 'admin' && req.user.id !== parseInt(req.params.id)) return res.status(403).json({ error: 'Forbidden' });
  try {
    const url = `/uploads/avatars/${req.file.filename}`;
    await pool.query('UPDATE employees SET avatar_url = ? WHERE id = ?', [url, req.params.id]);
    res.json({ avatar_url: url });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Attendance ────────────────────────────────────────────────────────────────

// POST /api/attendance/checkin
app.post('/api/attendance/checkin', authMiddleware, async (req, res) => {
  const { latitude, longitude } = req.body;
  const today = new Date().toISOString().split('T')[0];
  try {
    // Check if already checked in today
    const [existing] = await pool.query('SELECT * FROM attendance WHERE employee_id = ? AND date = ?', [req.user.id, today]);
    if (existing.length > 0) return res.status(400).json({ error: 'Already checked in today' });

    // Optional: validate GPS proximity to office
    const OFFICE_LAT = parseFloat(process.env.OFFICE_LAT || '28.6139');
    const OFFICE_LNG = parseFloat(process.env.OFFICE_LNG || '77.2090');
    const RADIUS_M = parseInt(process.env.OFFICE_RADIUS || '500');
    if (latitude && longitude) {
      const dist = haversineDistance(latitude, longitude, OFFICE_LAT, OFFICE_LNG);
      if (dist > RADIUS_M) return res.status(400).json({ error: `You are ${Math.round(dist)}m away from office. Must be within ${RADIUS_M}m.` });
    }

    const checkInTime = new Date().toTimeString().slice(0, 5);
    const isLate = checkInTime > '09:30';
    const [result] = await pool.query(
      'INSERT INTO attendance (employee_id, date, check_in, status, latitude, longitude) VALUES (?,?,?,?,?,?)',
      [req.user.id, today, checkInTime, isLate ? 'late' : 'present', latitude || null, longitude || null]
    );
    res.status(201).json({ id: result.insertId, check_in: checkInTime, status: isLate ? 'late' : 'present', date: today });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/attendance/checkout
app.post('/api/attendance/checkout', authMiddleware, async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  try {
    const [rows] = await pool.query('SELECT * FROM attendance WHERE employee_id = ? AND date = ?', [req.user.id, today]);
    if (!rows.length) return res.status(400).json({ error: 'No check-in found for today' });
    if (rows[0].check_out) return res.status(400).json({ error: 'Already checked out' });

    const checkOutTime = new Date().toTimeString().slice(0, 5);
    const [h1, m1] = rows[0].check_in.split(':').map(Number);
    const [h2, m2] = checkOutTime.split(':').map(Number);
    const workingHours = ((h2 * 60 + m2) - (h1 * 60 + m1)) / 60;

    await pool.query('UPDATE attendance SET check_out = ?, working_hours = ? WHERE id = ?', [checkOutTime, workingHours.toFixed(2), rows[0].id]);
    res.json({ check_out: checkOutTime, working_hours: workingHours.toFixed(2) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/attendance/today
app.get('/api/attendance/today', authMiddleware, async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  try {
    const empId = req.user.role === 'admin' ? null : req.user.id;
    let query = 'SELECT a.*, e.full_name, e.department FROM attendance a JOIN employees e ON a.employee_id = e.id WHERE a.date = ?';
    const params = [today];
    if (empId) { query += ' AND a.employee_id = ?'; params.push(empId); }
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/attendance/history
app.get('/api/attendance/history', authMiddleware, async (req, res) => {
  const { from, to, employee_id, page = 1, limit = 30 } = req.query;
  try {
    const empId = req.user.role !== 'admin' ? req.user.id : employee_id || null;
    let query = 'SELECT a.*, e.full_name, e.department FROM attendance a JOIN employees e ON a.employee_id = e.id WHERE 1=1';
    const params = [];
    if (empId) { query += ' AND a.employee_id = ?'; params.push(empId); }
    if (from) { query += ' AND a.date >= ?'; params.push(from); }
    if (to) { query += ' AND a.date <= ?'; params.push(to); }
    query += ' ORDER BY a.date DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/attendance/monthly-report
app.get('/api/attendance/monthly-report', authMiddleware, async (req, res) => {
  const { month, year, employee_id } = req.query;
  try {
    const empId = req.user.role !== 'admin' ? req.user.id : employee_id || null;
    let query = `
      SELECT e.employee_id, e.full_name, e.department,
        COUNT(CASE WHEN a.status='present' THEN 1 END) AS present_days,
        COUNT(CASE WHEN a.status='late' THEN 1 END) AS late_days,
        COUNT(CASE WHEN a.status='absent' THEN 1 END) AS absent_days,
        ROUND(AVG(a.working_hours), 2) AS avg_hours,
        SUM(a.working_hours) AS total_hours
      FROM employees e LEFT JOIN attendance a ON e.id = a.employee_id
        AND MONTH(a.date) = ? AND YEAR(a.date) = ?
      WHERE e.is_active = 1
    `;
    const params = [month || new Date().getMonth() + 1, year || new Date().getFullYear()];
    if (empId) { query += ' AND e.id = ?'; params.push(empId); }
    query += ' GROUP BY e.id ORDER BY e.full_name';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Leaves ────────────────────────────────────────────────────────────────────

// GET /api/leaves
app.get('/api/leaves', authMiddleware, async (req, res) => {
  try {
    const empId = req.user.role !== 'admin' ? req.user.id : null;
    let query = `SELECT l.*, e.full_name, e.department FROM leaves l JOIN employees e ON l.employee_id = e.id WHERE 1=1`;
    const params = [];
    if (empId) { query += ' AND l.employee_id = ?'; params.push(empId); }
    query += ' ORDER BY l.applied_date DESC';
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/leaves
app.post('/api/leaves', authMiddleware, async (req, res) => {
  const { leave_type, from_date, to_date, reason } = req.body;
  try {
    const days = Math.ceil((new Date(to_date) - new Date(from_date)) / 86400000) + 1;
    // Check balance
    const [bal] = await pool.query('SELECT * FROM leave_balance WHERE employee_id = ? AND leave_type = ? AND year = YEAR(CURDATE())', [req.user.id, leave_type]);
    if (bal.length && (bal[0].used + days > bal[0].total)) return res.status(400).json({ error: 'Insufficient leave balance' });
    const [result] = await pool.query(
      'INSERT INTO leaves (employee_id, leave_type, from_date, to_date, days, reason, status, applied_date) VALUES (?,?,?,?,?,?,?,CURDATE())',
      [req.user.id, leave_type, from_date, to_date, days, reason, 'pending']
    );
    res.status(201).json({ id: result.insertId, days, status: 'pending' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PUT /api/leaves/:id/status (Admin)
app.put('/api/leaves/:id/status', authMiddleware, adminOnly, async (req, res) => {
  const { status, remarks } = req.body;
  try {
    const [rows] = await pool.query('SELECT * FROM leaves WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Leave not found' });
    await pool.query('UPDATE leaves SET status = ?, approved_by = ?, approved_date = CURDATE(), remarks = ? WHERE id = ?', [status, req.user.id, remarks || null, req.params.id]);
    // Update balance if approved
    if (status === 'approved') {
      await pool.query('INSERT INTO leave_balance (employee_id, leave_type, year, used) VALUES (?,?,YEAR(CURDATE()),?) ON DUPLICATE KEY UPDATE used = used + ?',
        [rows[0].employee_id, rows[0].leave_type, rows[0].days, rows[0].days]);
    }
    res.json({ message: `Leave ${status}` });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/leaves/balance
app.get('/api/leaves/balance', authMiddleware, async (req, res) => {
  try {
    const empId = req.user.role !== 'admin' ? req.user.id : (req.query.employee_id || req.user.id);
    const [rows] = await pool.query('SELECT * FROM leave_balance WHERE employee_id = ? AND year = YEAR(CURDATE())', [empId]);
    const defaults = [{ leave_type: 'Casual', total: 12, used: 0 }, { leave_type: 'Sick', total: 10, used: 0 }, { leave_type: 'Paid', total: 20, used: 0 }];
    const result = defaults.map(d => { const found = rows.find(r => r.leave_type === d.leave_type); return found ? { ...d, used: found.used } : d; });
    res.json(result);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Announcements ─────────────────────────────────────────────────────────────

// GET /api/announcements
app.get('/api/announcements', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT a.*, e.full_name as posted_by_name FROM announcements a JOIN employees e ON a.posted_by = e.id ORDER BY a.created_at DESC LIMIT 20');
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/announcements (Admin)
app.post('/api/announcements', authMiddleware, adminOnly, async (req, res) => {
  const { title, body, priority = 'low' } = req.body;
  try {
    const [result] = await pool.query('INSERT INTO announcements (title, body, priority, posted_by) VALUES (?,?,?,?)', [title, body, priority, req.user.id]);
    res.status(201).json({ id: result.insertId });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Dashboard Stats ───────────────────────────────────────────────────────────

// GET /api/dashboard/stats
app.get('/api/dashboard/stats', authMiddleware, adminOnly, async (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  try {
    const [[total]] = await pool.query('SELECT COUNT(*) AS count FROM employees WHERE is_active = 1 AND role != "admin"');
    const [[present]] = await pool.query('SELECT COUNT(*) AS count FROM attendance WHERE date = ? AND status IN ("present","late")', [today]);
    const [[onLeave]] = await pool.query('SELECT COUNT(*) AS count FROM leaves WHERE ? BETWEEN from_date AND to_date AND status = "approved"', [today]);
    const [[pending]] = await pool.query('SELECT COUNT(*) AS count FROM leaves WHERE status = "pending"');
    const [[late]] = await pool.query('SELECT COUNT(*) AS count FROM attendance WHERE date = ? AND status = "late"', [today]);
    res.json({ total_employees: total.count, present_today: present.count, on_leave: onLeave.count, pending_leaves: pending.count, late_today: late.count });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ─── Utility ───────────────────────────────────────────────────────────────────
function haversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ─── Auto mark absent (run via cron at midnight) ──────────────────────────────
async function markAbsent() {
  const today = new Date().toISOString().split('T')[0];
  const day = new Date().getDay();
  if (day === 0 || day === 6) return; // Skip weekends
  try {
    await pool.query(`
      INSERT INTO attendance (employee_id, date, status)
      SELECT id, ?, 'absent' FROM employees
      WHERE is_active = 1 AND role = 'employee'
        AND id NOT IN (SELECT employee_id FROM attendance WHERE date = ?)
        AND id NOT IN (SELECT employee_id FROM leaves WHERE ? BETWEEN from_date AND to_date AND status = 'approved')
    `, [today, today, today]);
    console.log('Absent marking job completed:', today);
  } catch (err) { console.error('Absent marking error:', err.message); }
}

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 apexsinfo HRMS API running on http://localhost:${PORT}`);
  console.log(`📊 Endpoints available at http://localhost:${PORT}/api/`);
});

module.exports = { app, markAbsent };
