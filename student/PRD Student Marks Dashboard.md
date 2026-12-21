# PRD: Student Marks Dashboard

Version 1.1 | Stack: MongoDB, Express, React, Node.js, TypeScript | Deploy: Vercel (frontend), Render (backend)

## 1. Overview

A small web app for a school. Students log in with name, class and roll number, and fill in their marks for 10 subjects across 5 exams once. An admin can view and correct every student’s marks, class by class. After admin review, students can log in again and view their marks, but never edit them.

## 2. Goals and non-goals

**Goals**

- Simple student login with no password (name + class + roll number).
- One-time marks submission per student, enforced on the server.
- Admin dashboard to browse classes, students and marks, and edit anything.
- Read-only marks view for students after submission.

**Non-goals (v1)**

- Student passwords, OTP, email or SMS.
- Multiple admin accounts or roles.
- Grades, ranks, percentages, report card PDF, analytics.
- Bulk import, notifications.

## 3. Users

| User | What they do |
| --- | --- |
| Student | Logs in, submits marks once, views marks later (read-only) |
| Admin | Logs in, browses classes and students, edits and verifies marks |

## 4. Business rules

### 4.1 Classes and roll numbers

Valid class values: `6`, `7`, `8A`, `8B`.

| Class | Valid roll numbers |
| --- | --- |
| 6 | 601 to 634 |
| 7 | 701 to 738 |
| 8A | 801 to 831 |
| 8B | 801 to 828 |

Note: 8A and 8B share roll numbers 801 to 828, so the class value must always be `8A` or `8B`, never just `8`. In the UI, the class dropdown shows 6, 7, 8A, 8B. Roll number must be validated against the range of the chosen class, on both client and server.

### 4.2 Unique key

`uniqueKey = normalizedName + class + rollNumber`

- `normalizedName`: full name lowercased with ALL whitespace removed. Example: “Rahul Kumar Sharma” becomes `rahulkumarsharma`.
- Example key: `rahulkumarsharma8A805`.
- Stored in a field `uniqueKey` with a MongoDB unique index.
- Also add a second unique compound index on `(class, rollNumber)`. Reason: a roll number is unique within a class in real life, and without this a student who mistypes their name would silently create a duplicate record. If login finds the class and roll number already taken by a different name, return an error: “This roll number is already registered with a different name. Check your name or contact admin.”
- Name rules: 2 to 60 characters, letters and spaces only (also allow `.` and `'`). Store `fullName` trimmed with repeated spaces collapsed to one. Matching is case-insensitive.

### 4.3 Subjects and marks

- 10 subjects, fixed and pre-populated as the rows of the marksheet. Students cannot add, remove or rename them. Defined in ONE shared config file (`SUBJECTS` array), in this order: Hindi (`hindi`), English (`english`), Maths (`maths`), Science (`science`), Social Science (`socialScience`), Environment Science (`environmentScience`), Home Science (`homeScience`), Sanskrit (`sanskrit`), Arts (`arts`), Physical Education (`physicalEducation`).
- 5 exams, fixed, as the columns of the marksheet. Defined in the same config file (`EXAMS` array), in this order: Unit Test 1 (`unitTest1`), Half Yearly (`halfYearly`), Unit Test 2 (`unitTest2`), Yearly Exam (`yearlyExam`), Viva (`viva`).
- The marksheet is a grid of 10 rows (subjects) by 5 columns (exams), so 50 mark cells per student.
- Marks per cell: integer from 0 to the maximum marks of that exam. Each exam has a `maxMarks` value in the `EXAMS` config (default 100 until final).
- Student form: all 50 cells are required in one submission.

Marksheet layout (rows are subjects, columns are exams):

| Subject | Unit Test 1 | Half Yearly | Unit Test 2 | Yearly Exam | Viva |
| --- | --- | --- | --- | --- | --- |
| Hindi | – | – | – | – | – |
| English | – | – | – | – | – |
| Maths | – | – | – | – | – |
| Science | – | – | – | – | – |
| Social Science | – | – | – | – | – |
| Environment Science | – | – | – | – | – |
| Home Science | – | – | – | – | – |
| Sanskrit | – | – | – | – | – |
| Arts | – | – | – | – | – |
| Physical Education | – | – | – | – | – |

### 4.4 One-time submission

- A student can submit marks exactly once.
- Enforced on the server with an atomic update: update only where `submitted === false`. A second attempt returns `409 Conflict`. Never rely on the UI alone.
- After submission the student sees the same marks table as read-only.
- Only the admin can change marks after that.

### 4.5 Status

Each student record has a `status`:

- `NOT_SUBMITTED`: student has not filled marks yet.
- `SUBMITTED`: student submitted, admin has not verified.
- `VERIFIED`: admin has saved or verified the marks.

Student view shows a badge: “Pending verification” for `SUBMITTED`, “Verified by admin” for `VERIFIED`. When admin edits and saves marks, status becomes `VERIFIED`. Admin also has a “Mark as verified” button for when no change is needed.

## 5. Student flow

### 5.1 Login page (`/`)

- Fields: Full name (text), Class (dropdown: 6, 7, 8A, 8B), Roll number (number).
- Client validation: all required, roll within range for the class.
- On submit, call `POST /api/student/login`.
  - If no record exists for the unique key: create it (status `NOT_SUBMITTED`) and log in. First login creates the student record.
  - If a record exists: log in.
- On success, store the JWT and go to `/student/dashboard`.

### 5.2 Student dashboard (`/student/dashboard`)

- Header: name, class, roll number, Logout.
- If `NOT_SUBMITTED`: show an editable table with one row per subject (10 rows, names pre-filled and not editable) and one column per exam (Unit Test 1, Half Yearly, Unit Test 2, Yearly Exam, Viva), with a number input in each of the 50 cells. A “Submit marks” button opens a confirmation dialog: “You can submit only once. You will not be able to edit after this.” On confirm, call `POST /api/student/marks`.
- If `SUBMITTED` or `VERIFIED`: show the same table, read-only, with the status badge. No edit or submit controls.
- Show clear error messages for validation and server errors.

## 6. Admin flow

### 6.1 Admin login (`/admin/login`)

- Username and password.
- Single admin account. Credentials come from environment variables (`ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH` as a bcrypt hash). No registration, no signup page.
- On success, return a JWT with role `admin`.

### 6.2 Class cards (`/admin`)

- Four cards: 8A, 8B, 7, 6. Each shows the class name and the number of registered students and how many have submitted.
- Click a card to go to `/admin/class/:classId`.

### 6.3 Student list (`/admin/class/:classId`)

- Table with columns: Roll no., Name, Class, Status.
- Sorted by roll number. Search box by name (nice to have).
- Click a row to go to `/admin/student/:id`.

### 6.4 Student detail (`/admin/student/:id`)

- Top section: name, class, roll number, status.
- Marks section: the marksheet table with one row per subject (10 rows) and one column per exam (5 columns), 50 marks in total.
- Edit mode: admin can edit name, roll number, class and all marks, then Save. Even if the student has not submitted, admin can enter marks.
- Actions:
  - Save changes (status becomes `VERIFIED`).
  - Mark as verified.
  - Reset submission: sets status back to `NOT_SUBMITTED`, clears marks, so the student can submit again. Needs a confirmation dialog.
  - Delete student (confirmation dialog).
- If admin changes name, class or roll number: validate the roll range, recompute `uniqueKey`, and show a clear error on a duplicate (`409`).

## 7. Data model

**Collection: `students`**

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId |  |
| `fullName` | string | Trimmed, single spaces, display value |
| `class` | enum `'6' \| '7' \| '8A' \| '8B'` |  |
| `rollNumber` | number | Validated per class |
| `uniqueKey` | string | Unique index |
| `marks` | object | Nested: subject id, then exam id, then number (for example marks.maths.halfYearly). 10 subjects x 5 exams. Empty until submitted |
| `status` | enum | `NOT_SUBMITTED`, `SUBMITTED`, `VERIFIED` |
| `submittedAt` | Date or null |  |
| `verifiedAt` | Date or null |  |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps |

Indexes: unique on `uniqueKey`; unique compound on `(class, rollNumber)`.

Use a pre-validate hook or a single helper function `buildUniqueKey(name, class, roll)` so the key is always generated in one place.

## 8. API design

Base path `/api`. All responses are JSON. Auth uses `Authorization: Bearer <jwt>`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/student/login` | none | Find or create student, return JWT |
| GET | `/student/me` | student | Own profile, status and marks |
| POST | `/student/marks` | student | Submit marks once (409 if already submitted) |
| POST | `/admin/login` | none | Admin login, return JWT |
| GET | `/admin/classes` | admin | Class list with counts |
| GET | `/admin/classes/:classId/students` | admin | Students in a class |
| GET | `/admin/students/:id` | admin | Full student record |
| PATCH | `/admin/students/:id` | admin | Edit name, class, roll, marks |
| POST | `/admin/students/:id/verify` | admin | Mark as verified |
| POST | `/admin/students/:id/reset` | admin | Reset submission |
| DELETE | `/admin/students/:id` | admin | Delete student |
| GET | `/health` | none | Health check for Render |

Standard error shape: `{ "error": { "code": "STRING", "message": "Human readable" } }`. Use status codes 400 (validation), 401, 403, 404, 409, 429, 500.

## 9. Authorization

- Student JWT payload: `{ role: 'student', studentId }`, expiry 8 hours.
- Admin JWT payload: `{ role: 'admin' }`, expiry 8 hours.
- Middleware `requireStudent` and `requireAdmin`. A student can only ever read or write their own record (use `studentId` from the token, never from the request body or URL).
- Frontend route guards redirect to the right login page when the token is missing or expired.

## 10. Validation and security

- Use Zod on the server for all request bodies; share schemas or constants (classes, roll ranges, subjects, exams, max marks) between client and server where possible.
- Student login has no password, so anyone who knows a classmate’s name, class and roll number can see that classmate’s marks. This is accepted for v1. Mitigate with rate limiting on both login routes (for example 10 requests per 15 minutes per IP using `express-rate-limit`) and `helmet`.
- Never expose admin credentials to the client. Hash with bcrypt.
- Sanitize inputs against NoSQL injection (reject objects in string fields; Zod handles most of this).
- CORS: allow only the Vercel frontend origin, set from the `CLIENT_URL` environment variable.

## 11. Tech stack and project structure

- Frontend: React + Vite + TypeScript, React Router, Axios or fetch wrapper, Tailwind CSS, React Hook Form + Zod.
- Backend: Node.js + Express + TypeScript, Mongoose, Zod, jsonwebtoken, bcrypt, helmet, cors, express-rate-limit, dotenv.
- Database: MongoDB Atlas (free tier).

```
student-marks-dashboard/
  client/        # Vite React TS app
    src/
      pages/ components/ api/ context/ config/ types/
  server/
    src/
      config/ models/ routes/ controllers/ middleware/ utils/ validators/
      index.ts
  README.md
```

Token storage: keep the JWT in `sessionStorage` and send it as a Bearer header. This avoids cross-site cookie problems when frontend (Vercel) and backend (Render) are on different domains.

## 12. UI requirements

- Clean, simple, responsive (works on mobile, tables scroll horizontally on small screens).
- Loading states, empty states (“No students registered in this class yet”), and error toasts.
- Marks tables: a header row with the 5 exam names, then one row per subject (subject name in the first column) with inputs or values in the other cells.
- Disable the submit button while the request is in flight to prevent double submits.

## 13. Environment variables

**Server (Render)**

```
PORT=5000
MONGODB_URI=
JWT_SECRET=
ADMIN_USERNAME=
ADMIN_PASSWORD_HASH=
CLIENT_URL=https://your-app.vercel.app
```

**Client (Vercel)**

```
VITE_API_URL=https://your-api.onrender.com/api
```

## 14. Deployment

- **Render (backend):** Web Service, root directory `server`, build command `npm install && npm run build`, start command `node dist/index.js`, health check path `/health`. Add the env vars above. Note: the free tier sleeps after inactivity, so the first request can take 30 to 60 seconds. Show a “Waking up server, please wait” message if a request takes long.
- **MongoDB Atlas:** create a database user, and allow network access from `0.0.0.0/0` (Render free tier has no fixed IP).
- **Vercel (frontend):** root directory `client`, framework preset Vite. Add `vercel.json` with a rewrite of all routes to `/index.html` so React Router deep links work.
- Provide a seed script (`npm run seed:admin`) or a README step explaining how to generate `ADMIN_PASSWORD_HASH`.

## 15. Acceptance criteria

1. Student with valid name, class and roll number can log in; a new record is created on first login.
2. Roll 805 with class 6 is rejected; roll 829 with class 8B is rejected; roll 801 works for both 8A and 8B as separate students.
3. “Rahul Sharma” and “rahul  sharma” (same class and roll) resolve to the same student.
4. A second student with the same class and roll but a different name is rejected with a clear message.
5. Student can submit marks once; a second submission (including a direct API call) returns 409.
6. After submission the student sees a read-only table and cannot edit.
7. Admin sees four class cards, opens one, sees its students, opens one, and sees the marksheet with 10 subject rows and 5 exam columns.
8. Admin can edit name, roll, class and marks, and invalid or duplicate values are rejected with clear errors.
9. After admin saves, the student sees the updated marks with a “Verified” badge on next login.
10. A student token cannot access any admin route, and cannot read another student’s data.
11. App works when deployed on Vercel and Render with deep links (refresh on `/admin/class/8A` does not 404).

## 16. Suggested build order for the LLM

1. Scaffold the monorepo, TypeScript configs, lint, shared constants (classes, roll ranges, subjects, exams).
2. Backend: DB connection, `Student` model, `buildUniqueKey`, validators.
3. Backend: student routes, then admin routes, auth middleware, rate limiting.
4. Frontend: routing, auth context, API client, route guards.
5. Frontend: student login and dashboard pages.
6. Frontend: admin login, class cards, student list, student detail with edit.
7. Polish: loading, errors, responsive layout.
8. README with local setup and deployment steps; `vercel.json`; `.env.example` files.

## 17. Open items

- Maximum marks for each of the 5 exams (default 100 each until confirmed). Whether any cell can be left empty or marked absent, for example Viva for Arts or Physical Education (v1 assumption: all 50 cells are required).
- Whether students should see their marks before admin verification (v1 assumption: yes, with a “Pending verification” badge).
