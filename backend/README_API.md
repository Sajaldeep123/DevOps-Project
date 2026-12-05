# DevOps Optimizer Dashboard — Backend API & Setup Guide

Base URL: `http://localhost:5000/api`

---

## 1. Setup & Run Instructions

### Prerequisites
- Python 3.10+
- MySQL Server 8.0+ / 9.x
- Node.js 18+ & npm

### Step 1: Configure MySQL & Environment Variables
1. Create the MySQL database (or run `backend/scripts/schema.sql`):
   ```sql
   CREATE DATABASE IF NOT EXISTS devops_optimizer CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
2. Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=devops_optimizer`, `SECRET_KEY`).
3. Ensure root `.env` has:
   ```env
   VITE_API_BASE_URL=http://localhost:5000/api
   ```

### Step 2: Install Python Dependencies & Initialize Migrations
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Initialize/apply Flask-Migrate database migrations
$env:FLASK_APP="run.py"
flask db upgrade

# Seed demonstration data
python scripts/seed.py
```

### Step 3: Start Backend & Frontend
```powershell
# Terminal 1 (from backend/)
.\venv\Scripts\python.exe run.py

# Terminal 2 (from project root)
npm run dev
```

---

## 2. REST API Reference

> **Authentication:** All endpoints except `GET /api/health`, `POST /api/auth/register`, and `POST /api/auth/login` require an `Authorization: Bearer <token>` header.

### Authentication & Profile

- `POST /api/auth/register` -> Creates a user account (`name`, `email`, `password`, optional `role`, `organization`) and returns `{ "token": "...", "user": {...} }` (`201 Created`).
- `POST /api/auth/login` -> Authenticates (`email`, `password`) and returns `{ "token": "...", "user": {...} }` (`200 OK`, or `401` on invalid credentials).
- `POST /api/auth/logout` -> Invalidates active tokens by incrementing the user's `token_version` (`200 OK`).
- `GET /api/auth/me` -> Returns `{ "user": {...} }` for the authenticated user.
- `PUT /api/auth/profile` -> Updates `name`, `email`, `role`, and `organization`.
- `PUT /api/auth/password` -> Verifies `current_password`, updates `new_password`, and returns a fresh `token`.

### Health & Settings

#### `GET /api/health`
Response (`200 OK`):
```json
{
  "status": "healthy",
  "database": "connected",
  "service": "devops-optimizer-backend",
  "timestamp": "2026-12-04T18:00:00+00:00"
}
```

#### `GET /api/settings`
Response (`200 OK`):
```json
{
  "id": 1,
  "api_base_url": "http://localhost:5000/api",
  "theme": "system",
  "auto_refresh": false,
  "refresh_interval": 30,
  "updated_at": "2026-12-04T18:00:00Z"
}
```

#### `PUT /api/settings`
Request:
```json
{
  "api_base_url": "http://localhost:5000/api",
  "theme": "light"
}
```

---

### Dashboard

#### `GET /api/dashboard/stats`
Response (`200 OK`):
```json
{
  "total_runs": 6,
  "completed_runs": 6,
  "success_runs": 4,
  "failed_runs": 1,
  "cancelled_runs": 1,
  "running_runs": 0,
  "success_rate": 66.7,
  "avg_duration": 310.8
}
```

#### `GET /api/dashboard/trends`
Response (`200 OK`):
```json
{
  "trends": [
    { "date": "Nov 30", "full_date": "2026-11-30", "baseline": 405.0, "optimized": 318.2, "runs": 1, "failed": 0 }
  ]
}
```

#### `GET /api/dashboard/stage-metrics`
Response (`200 OK`):
```json
{
  "stages": [
    { "name": "Checkout", "stage_name": "Checkout", "avg_duration": 5.2, "failure_rate": 0.0, "runs": 6, "status": "Healthy" },
    { "name": "Test", "stage_name": "Test", "avg_duration": 162.0, "failure_rate": 20.0, "runs": 5, "status": "Bottleneck" }
  ]
}
```

#### `GET /api/dashboard/recent-runs?limit=5`
Returns latest pipeline runs with nested `stages`.

---

### Pipeline Runs

#### `GET /api/runs`
Optional query params: `?status=failed&search=auth`. Returns `{ "runs": [...], "total": 6 }`.

#### `GET /api/runs/{id}`
Supports numeric primary key (`1`) or string `run_id` (`run-4029`).

#### `POST /api/runs`
Request:
```json
{
  "run_id": "run-4030",
  "workflow_name": "Production Deploy",
  "branch": "main",
  "commit_sha": "a1b2c3d",
  "status": "success",
  "trigger_type": "push",
  "execution_logs": "Optional runner stdout...",
  "stages": [
    { "stage_name": "Checkout", "duration": 5, "status": "success" },
    { "stage_name": "Build", "duration": 120, "status": "success" }
  ]
}
```
Response (`201 Created`): Created run object including `stages`.

#### `PUT /api/runs/{id}`
Updates run fields and optionally replaces `stages`.

#### `DELETE /api/runs/{id}`
Deletes the run and cascades related `pipeline_stages` and `pipeline_metrics` safely.

---

### Optimization

- `GET /api/optimization/recommendations`
- `POST /api/optimization/recommendations`
- `PUT /api/optimization/recommendations/{id}` (e.g. `{ "reviewed": true }`)
- `DELETE /api/optimization/recommendations/{id}`
- `POST /api/optimization/analyze` (runs rule-based analyzer on stored stage metrics)

---

### Mutation Testing

- `GET /api/mutation` -> `{ "mutations": [...], "total": 6 }`
- `POST /api/mutation` -> Creates a mutation test record (`result`: `killed` | `survived` | `timeout`)
- `DELETE /api/mutation/{id}` -> Deletes a mutation test record (`200 OK`)
- `GET /api/mutation/stats`:
```json
{
  "total_mutations": 6,
  "valid_mutations": 5,
  "killed_mutations": 3,
  "survived_mutations": 2,
  "timeout_mutations": 1,
  "mutation_score": 60.0,
  "vulnerable_file": "auth.js",
  "vulnerable_file_survived_count": 1
}
```

---

### Analytics

- `GET /api/analytics/overview`
- `GET /api/analytics/trends`
- `GET /api/analytics/stages`

---

### Comparison

#### `POST /api/comparison/calculate`
Request:
```json
{
  "stage_name": "Total Pipeline",
  "baseline_duration": 420,
  "optimized_duration": 280
}
```
Response (`201 Created`):
```json
{
  "comparison": {
    "id": 2,
    "stage_name": "Total Pipeline",
    "baseline_duration": 420.0,
    "optimized_duration": 280.0,
    "time_saved": 140.0,
    "improvement_percentage": 33.33,
    "created_at": "2026-12-04T18:10:00Z"
  },
  "baseline_duration": 420.0,
  "optimized_duration": 280.0,
  "time_saved": 140.0,
  "improvement_percentage": 33.33,
  "stage_breakdown": [...]
}
```

#### `GET /api/comparison/history`
Returns `{ "history": [...], "total": N }`.

#### `DELETE /api/comparison/history/{id}`
Deletes a saved comparison history record (`200 OK`).
