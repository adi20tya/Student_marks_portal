# Student Marks Dashboard

A full-stack web application for a school where students log in with their name, class, and roll number to submit marks once across 10 subjects and 5 exams, and an admin can browse classes, review, edit, verify, reset, or delete student records.

## Tech Stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, React Router, React Hook Form, Zod, Axios
- **Backend:** Node.js, Express, TypeScript, Mongoose, Zod, JWT, bcrypt, helmet, cors, express-rate-limit
- **Database:** MongoDB Atlas

## Project Structure

```
student-marks-dashboard/
  client/          # Vite + React + TypeScript frontend
  server/          # Express + TypeScript + Mongoose backend
  README.md
```

## Local Setup

### 1. Backend (`server/`)

```bash
cd server
npm install
cp .env.example .env
```

Generate a bcrypt hash for your admin password:

```bash
npm run seed:admin -- YourStrongPasswordHere
```

Copy the printed `ADMIN_PASSWORD_HASH` into `server/.env` along with your `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL=http://localhost:5173`.

Start the development server:

```bash
npm run dev
```

### 2. Frontend (`client/`)

```bash
cd client
npm install
cp .env.example .env
```

Ensure `client/.env` points to your local backend:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the Vite dev server:

```bash
npm run dev
```

## Deployment

### MongoDB Atlas

1. Create a free-tier cluster and database user.
2. Under Network Access, allow `0.0.0.0/0` (Render free tier does not have a static outbound IP).

### Backend (Render)

1. Create a new **Web Service** pointing to this repository.
2. Set **Root Directory** to `server`.
3. **Build Command:** `npm install && npm run build`
4. **Start Command:** `node dist/index.js`
5. **Health Check Path:** `/health`
6. Add environment variables:
   - `PORT=5000`
   - `MONGODB_URI`
   - `JWT_SECRET`
   - `ADMIN_USERNAME`
   - `ADMIN_PASSWORD_HASH`
   - `CLIENT_URL=https://your-app.vercel.app`

### Frontend (Vercel)

1. Import this repository into Vercel.
2. Set **Root Directory** to `client`.
3. **Framework Preset:** Vite.
4. `client/vercel.json` is included so React Router deep links rewrite to `/index.html`.
5. Add environment variable:
   - `VITE_API_URL=https://your-api.onrender.com/api`
