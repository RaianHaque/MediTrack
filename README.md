# MediTrack API

Backend-only REST API for hospital management: patient records, role-based access control, medical prescriptions with audit logging, and atomic patient admission/transfer/discharge against a fixed pool of beds and cabins.

Built with **Node.js (ESM)**, **Express 4**, **MongoDB + Mongoose 7** (standalone-safe, no transactions), **Zod**, **JWT**, **bcryptjs**, **Helmet**, **express-rate-limit**, **Jest + Supertest**, and **Postman/Newman**.

---

## Architecture

```text
Client (Postman / curl / App)
            │
            ▼
   Express App (app.js)
   ├── helmet() + cors() + express.json()
   ├── Routes (/api/*)
   │     └── validate(zod) ─► protect(JWT) ─► authorize(...roles)
   │                                │
   │                                ▼
   │                          Controllers (asyncHandler)
   │                                │
   │                                ▼
   │                           Services (business rules & atomic ops)
   │                                │
   │                                ▼
   │                           Mongoose Models (MongoDB)
   ├── notFound (404)
   └── errorHandler (ApiError / Zod / Mongoose / JWT / 11000)
```

Standard response envelopes:
- **Success:** `{ "success": true, "data": ... }`
- **Error:** `{ "success": false, "error": { "message": "...", "details": ... } }` (`stack` hidden when `NODE_ENV=production`)

---

## Setup (Windows PowerShell)

1. Navigate to the project folder:
   ```powershell
   cd D:\Class\5thSemester\Backend\MediTrack
   ```
2. Install dependencies:
   ```powershell
   npm install
   ```
3. Copy `.env.example` to `.env` and fill in your MongoDB URIs and a long random `JWT_SECRET`:
   ```powershell
   Copy-Item .env.example .env
   ```
   > Use **separate** databases for `MONGODB_URI` and `MONGODB_URI_TEST`. Tests refuse to run if they are equal.
4. Seed the database (resets collections and creates indexes, users, wards, 18 beds, and 5 patients):
   ```powershell
   npm run seed -- --reset
   ```
5. Start the development server:
   ```powershell
   npm run dev
   ```
6. Run the automated test suite (Jest + Supertest):
   ```powershell
   npm test
   ```

---

## Seed Credentials

| Role | Email | Password | Details |
|---|---|---|---|
| `admin` | `admin@meditrack.com` | `Admin@123` | Full access (users, wards, beds, soft delete, records, admissions) |
| `doctor` | `doctor@meditrack.com` | `Doctor@123` | Specialization: Cardiology |
| `staff` | `staff@meditrack.com` | `Staff@123` | Patients, admissions/transfers/discharge, read beds/wards (no medical records) |

Seeded inventory:
- **Wards:** `General Ward A`, `Cabin Block B`, `ICU`
- **Beds (18 total):**
  - 10 general (`G-01`..`G-10`) — `1000/day`
  - 5 cabins (`C-01`..`C-05`) — `3500/day`
  - 3 ICU (`ICU-01`..`ICU-03`) — `8000/day`
- **Patients:** 5 sample patients (`P-000001`..`P-000005`), generated via `Counter` so sequence stays consistent.

---

## Endpoints & Required Roles

Base URL: `http://localhost:5000/api` (health check is at `GET http://localhost:5000/`)

| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| `GET` | `/` | Public | Health check (`MediTrack API is running`) |
| `POST` | `/api/auth/login` | Public | Login (rate-limited: 10 attempts / 15 min per IP, skipped in `test`) |
| `GET` | `/api/auth/me` | Any authenticated | Get current user profile |
| `POST` | `/api/auth/register` | `admin` | Register a new `admin`, `doctor`, or `staff` user |
| `GET` | `/api/users?role=` | `admin`, `staff`, `doctor` | List users (filter by `role`, `isActive`) |
| `POST` | `/api/patients` | `admin`, `staff` | Register patient (auto `P-000001` ID) |
| `GET` | `/api/patients` | `admin`, `staff`, `doctor` | List patients (`?search=`, `?bloodGroup=`, `?gender=`, pagination) |
| `GET` | `/api/patients/:id` | `admin`, `staff`, `doctor` | Get patient by ID (404 if soft-deleted) |
| `PUT` | `/api/patients/:id` | `admin`, `staff` | Update patient |
| `DELETE` | `/api/patients/:id` | `admin` | Soft-delete patient (409 if active admission) |
| `POST` | `/api/patients/:id/records` | `doctor`, `admin` | Create medical record & prescription (`CREATE_RECORD` audit) |
| `GET` | `/api/patients/:id/records` | `doctor`, `admin` | List patient records (`READ_RECORD` audit; `staff` → 403) |
| `GET` | `/api/records/:id` | `doctor`, `admin` | Get single medical record (`READ_RECORD` audit) |
| `PUT` | `/api/records/:id` | `doctor` (author only), `admin` | Update medical record (`UPDATE_RECORD` audit) |
| `POST` | `/api/wards` | `admin` | Create ward |
| `GET` | `/api/wards` | `admin`, `staff`, `doctor` | List wards |
| `POST` | `/api/beds` | `admin` | Create bed |
| `GET` | `/api/beds` | `admin`, `staff`, `doctor` | List beds (`?status=`, `?type=`, `?ward=`) |
| `PATCH` | `/api/beds/:id/status` | `admin` | Set bed to `available` or `maintenance` (409 if occupied) |
| `POST` | `/api/admissions` | `admin`, `staff` | Admit patient into an available bed (`ADMIT` audit) |
| `GET` | `/api/admissions` | `admin`, `staff`, `doctor` | List admissions (`?status=`, `?patient=`) |
| `GET` | `/api/admissions/:id` | `admin`, `staff`, `doctor` | Get admission by ID |
| `PATCH` | `/api/admissions/:id/transfer` | `admin`, `staff` | Transfer patient to another available bed (`TRANSFER` audit) |
| `PATCH` | `/api/admissions/:id/discharge` | `admin`, `staff` | Discharge patient, calculate bill, free bed (`DISCHARGE` audit) |
| `GET` | `/api/dashboard/beds` | `admin`, `staff`, `doctor` | Bed occupancy summary grouped by type and ward (aggregation) |
| `GET` | `/api/dashboard/stats` | `admin`, `staff`, `doctor` | Active admissions, today's admissions/discharges, average stay |

---

## Admission & Bed-Limit Guarantees (Standalone MongoDB)

No MongoDB multi-document transactions are used. Instead, consistency is enforced using atomic conditional updates and compensating rollbacks:

1. **Fixed Capacity:** An admission can never be created without occupying an existing `available` `Bed` document. Beds in `maintenance` cannot be allocated (`409`). Occupied beds cannot be switched to `maintenance` (`409`).
2. **Race-Safe Bed Allocation:** `Bed.findOneAndUpdate({ _id: bedId, status: 'available' }, { status: 'occupied' }, { new: true })` guarantees that under concurrent requests only one caller wins the bed (`201`) and all others receive `409 Bed not available`.
3. **One Active Admission per Patient:** Enforced both in application code and via a partial unique index `{ patient: 1 }` with `{ partialFilterExpression: { status: 'admitted' } }`.
4. **Compensating Rollbacks:** If creating the `Admission` fails after occupying a bed (or if updating during a transfer fails after occupying the new bed), the occupied bed is immediately released back to `available`.
5. **Stay History & Frozen Pricing:** Each `bedStay` stores `pricePerDay` frozen at allocation time. On discharge:
   - Per stay: `days = Math.max(1, Math.ceil(hours / 24))`
   - `totalBill = sum(days × pricePerDay)`
   - Total `days = sum(stay days)`
   - Status transitions atomically (`status: 'admitted' → 'discharged'`) to prevent double-discharge race conditions.

---

## Postman & Newman

Both files live in `postman/`:
- `postman/meditrack.postman_collection.json` (Collection v2.1, folders `0 Health` through `8 Error Cases`)
- `postman/local.postman_environment.json` (`MediTrack Local`)

### Using Postman Desktop
1. Import both files into Postman.
2. Select the **MediTrack Local** environment.
3. Ensure the server is running on a freshly seeded database (`npm run seed -- --reset`, then `npm run dev`).
4. Open the Collection Runner and run all folders in order (`0` → `8`). Tokens and IDs are chained automatically.

### Using Newman (CLI)
```powershell
npx newman run postman/meditrack.postman_collection.json -e postman/local.postman_environment.json
```
