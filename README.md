# 🏢 PeopleCore HRMS — Complete Setup Guide

## 📁 Project Structure

```
hrms-app/
├── index.html              ← ✅ Frontend (React SPA — open directly in browser)
├── backend/
│   ├── server.js           ← Node.js + Express API
│   ├── package.json
│   └── .env.example
├── database/
│   └── schema.sql          ← MySQL schema + seed data
└── README.md
```

---

## 🚀 Quick Start (Frontend Only)

The `index.html` is a **self-contained React SPA**. Just open it in any browser:

```bash
open index.html
# Or serve it:
npx serve .
```

**Demo Login Credentials:**
| Role     | ID / Email              | Password   |
|----------|------------------------|------------|
| Admin    | `ADM001`               | `admin123` |
| Admin    | `admin@peoplecore.io`  | `admin123` |
| Employee | `EMP001`               | `emp123`   |
| Employee | `arjun@peoplecore.io`  | `emp123`   |

---

## 🔧 Full Stack Setup (with Backend + MySQL)

### 1. Prerequisites
- Node.js 18+
- MySQL 8.0+
- npm or yarn

### 2. Database Setup
```bash
# Login to MySQL
mysql -u root -p

# Run the schema
mysql -u root -p < database/schema.sql
```

### 3. Backend Setup
```bash
cd backend
npm install

# Copy and edit environment variables
cp .env.example .env
# Edit .env with your MySQL credentials
```

**`.env` file:**
```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=yourpassword
DB_NAME=peoplecore_hrms
JWT_SECRET=your_super_secret_key_here
CLIENT_URL=http://localhost:3000
OFFICE_LAT=28.6139
OFFICE_LNG=77.2090
OFFICE_RADIUS=500
```

```bash
# Start the server
npm start
# or with nodemon for development:
npm run dev
```

### 4. Frontend (Connect to Backend)

If using the standalone `index.html`, update the API base URL at the top of the script section:
```javascript
const API_BASE = 'http://localhost:5000/api';
```

Or for a React project:
```bash
npx create-react-app hrms-frontend
# Copy components from index.html into src/
```

---

## 📡 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login with ID/email + password |
| POST | `/api/auth/forgot-password` | Request password reset |
| POST | `/api/auth/change-password` | Change password (auth required) |

### Employees
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/employees` | List all employees | Admin |
| GET | `/api/employees/:id` | Get employee by ID | Auth |
| POST | `/api/employees` | Create employee | Admin |
| PUT | `/api/employees/:id` | Update employee | Admin/Self |
| DELETE | `/api/employees/:id` | Deactivate employee | Admin |
| POST | `/api/employees/:id/avatar` | Upload profile photo | Auth |

### Attendance
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/attendance/checkin` | Check in (with GPS) | Auth |
| POST | `/api/attendance/checkout` | Check out | Auth |
| GET | `/api/attendance/today` | Today's attendance | Auth |
| GET | `/api/attendance/history` | Attendance history | Auth |
| GET | `/api/attendance/monthly-report` | Monthly report | Auth |

### Leaves
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/leaves` | List leaves | Auth |
| POST | `/api/leaves` | Apply for leave | Auth |
| PUT | `/api/leaves/:id/status` | Approve/Reject | Admin |
| GET | `/api/leaves/balance` | Leave balance | Auth |

### Other
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/announcements` | List announcements | Auth |
| POST | `/api/announcements` | Post announcement | Admin |
| GET | `/api/dashboard/stats` | Dashboard stats | Admin |

---

## 🗺️ GPS Attendance Integration

The system uses the **Haversine formula** to calculate distance from office.

**Check-in payload:**
```json
POST /api/attendance/checkin
{
  "latitude": 28.6139,
  "longitude": 77.2090
}
```

**To enable real GPS in the frontend:**
```javascript
navigator.geolocation.getCurrentPosition(pos => {
  fetch('/api/attendance/checkin', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ latitude: pos.coords.latitude, longitude: pos.coords.longitude })
  });
});
```

**For Google Maps display, add to HTML:**
```html
<script src="https://maps.googleapis.com/maps/api/js?key=YOUR_KEY&callback=initMap"></script>
```

---

## 🗃️ Database Schema Overview

```
employees          ← Core user table
attendance         ← Daily check-in/out with GPS
leaves             ← Leave applications
leave_balance      ← Per-employee leave quota
announcements      ← Company-wide notices
notifications      ← Per-user notification log
```

---

## 🔒 Security Features

- **JWT Authentication** with 8-hour expiry
- **bcrypt password hashing** (10 rounds)
- **Role-based access control** (admin/employee)
- **GPS radius enforcement** for check-in
- **Duplicate check-in prevention**
- **CORS protection**
- **Multer file size limits** (5MB avatars)

---

## ⚙️ Auto-mark Absent (Cron Job)

Add to your server or use a cron scheduler:

```javascript
// Install: npm install node-cron
const cron = require('node-cron');
const { markAbsent } = require('./server');

// Run at 11:59 PM every weekday
cron.schedule('59 23 * * 1-5', markAbsent);
```

---

## 📦 Backend Dependencies

```json
{
  "dependencies": {
    "express": "^4.18.2",
    "mysql2": "^3.6.0",
    "bcryptjs": "^2.4.3",
    "jsonwebtoken": "^9.0.2",
    "cors": "^2.8.5",
    "multer": "^1.4.5",
    "dotenv": "^16.3.1"
  },
  "devDependencies": {
    "nodemon": "^3.0.1"
  }
}
```

Install: `npm install express mysql2 bcryptjs jsonwebtoken cors multer dotenv`

---

## 🎨 Features Summary

| Module | Features |
|--------|----------|
| **Auth** | JWT login, role-based, forgot password |
| **Dashboard** | Stats cards, charts, live clock, notifications |
| **Attendance** | Check-in/out, GPS capture, timer, history, monthly calendar |
| **Employees** | Directory cards, add/edit/delete, search/filter |
| **Leaves** | Apply, approve/reject, balance tracker, history |
| **Profile** | Edit info, upload photo, change password |
| **Reports** | Line/bar/doughnut charts, performance table |
| **Announcements** | Post, priority levels, read by all |
| **Settings** | Notifications, GPS radius config |

---

*PeopleCore HRMS — Built with React + Node.js + MySQL*
