# Server

Express API for the ERP backend.

## Setup

```bash
cp .env.example .env
npm install
npm run dev
```

Set `JWT_SECRET` in `.env` before calling auth routes.

## Routes

- GET /api/test
- POST /api/auth/register
- POST /api/auth/login
- GET /api/auth/me
- POST /api/attendance
- POST /api/attendance/bulk
- GET /api/attendance/student/:studentId
- GET /api/attendance/student/:studentId/percentage
- GET /api/dashboard/overview
- POST /api/fees
- PATCH /api/fees/:id/status
- GET /api/fees/student/:studentId
- GET /api/fees/:id/receipt
- POST /api/faculty
- GET /api/faculty
- GET /api/faculty/:id
- PUT /api/faculty/:id
- PATCH /api/faculty/:id/subjects
- DELETE /api/faculty/:id
- POST /api/notifications
- GET /api/notifications
- GET /api/notifications/my
- PATCH /api/notifications/:id/read
- POST /api/results
- GET /api/results/student/:studentId
- POST /api/students
- GET /api/students
- GET /api/students/:id
- PUT /api/students/:id
- DELETE /api/students/:id
- GET /health
