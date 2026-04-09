# ⚡ Smart Invoice Generator

![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?style=flat&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-dev-003B57?style=flat&logo=sqlite&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-prod-4169E1?style=flat&logo=postgresql&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)

> **A full-stack SaaS application for freelancers and small businesses to create, manage, and export professional invoices — in seconds.**

---

## 🎯 The Problem

Small businesses and freelancers waste hours on invoicing:

- Building invoices manually in Word or Google Docs
- Losing track of which invoices are paid vs outstanding
- Sending unprofessional-looking PDFs that hurt their credibility

**Smart Invoice Generator** solves all three in one clean product:
✅ Create invoices with dynamic line items in under 60 seconds  
✅ Track status: Draft → Sent → Paid → Overdue  
✅ Export pixel-perfect PDF invoices with one click

---

## 🛠 Tech Stack

| Layer      | Technology |
|------------|-----------|
| Frontend   | React 18 + Vite + Tailwind CSS |
| Backend    | Python FastAPI |
| Auth       | JWT (access + refresh tokens) |
| Database   | SQLite (dev) → PostgreSQL (prod) |
| ORM        | SQLAlchemy 2.0 + Alembic migrations |
| PDF        | WeasyPrint (HTML → PDF) |
| Forms      | react-hook-form |

---

## ✨ Features

- **Auth** — Register, login, JWT access + refresh tokens with silent refresh
- **Dashboard** — Revenue summary, outstanding amount, invoice count by status
- **Invoice builder** — Dynamic line items, live total calculation, tax & discount support
- **PDF export** — Professional branded PDF with company logo, bank details, and line items
- **Client manager** — Full CRUD with inline form panel
- **Company settings** — Logo, address, bank details printed on every invoice
- **Status workflow** — Draft → Sent → Paid → Overdue with one-click updates
- **Multi-currency** — USD, EUR, GBP, AED, SAR, CAD, AUD

---

## 🚀 Running Locally

### Prerequisites

- Python 3.11+
- Node.js 18+

### Backend setup

```bash
cd backend

# Create a virtual environment
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Open .env and set SECRET_KEY to a random string:
# openssl rand -hex 32

# Start the API server
uvicorn app.main:app --reload --port 8000
```

API docs available at: **<http://localhost:8000/docs>**

### Frontend setup

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
cp .env.example .env

# Start the dev server
npm run dev
```

App runs at: **<http://localhost:5173>**

> The Vite dev server proxies `/api` requests to `localhost:8000` automatically — no CORS setup needed during development.

---

## 📁 Project Structure

```
smart-invoice-generator/
├── backend/
│   ├── app/
│   │   ├── api/v1/         # Route handlers (auth, invoices, clients, companies)
│   │   ├── core/           # Config, database, JWT security
│   │   ├── models/         # SQLAlchemy ORM models
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── services/       # PDF generation service
│   │   ├── templates/      # Jinja2 HTML template for PDF invoices
│   │   └── main.py         # FastAPI app factory
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── api/            # Axios client + typed API functions
│   │   ├── components/     # Reusable UI components (Layout, StatusBadge)
│   │   ├── context/        # React auth context
│   │   └── pages/          # Route-level page components
│   ├── package.json
│   └── .env.example
│
└── README.md
```

---

## 🔒 Security Design

- Passwords hashed with **bcrypt** — never stored in plaintext
- **Dual JWT tokens**: short-lived access (30 min) + long-lived refresh (7 days)
- **Silent token refresh**: expired access tokens are automatically renewed without logging the user out
- **Tenant isolation**: every database query filters by `owner_id` — users can never access each other's data
- CORS restricted to configured origins only

---

## 🗺 Future Roadmap

- [ ] **Email delivery** — Send invoices directly to clients via SendGrid/Mailgun
- [ ] **Recurring invoices** — Auto-generate invoices on a schedule
- [ ] **Stripe integration** — Accept online payments, auto-mark as paid on webhook
- [ ] **Client portal** — Shareable link for clients to view and pay invoices
- [ ] **Invoice templates** — Multiple PDF designs to choose from
- [ ] **Expense tracking** — Track costs against projects
- [ ] **Multi-user teams** — Invite team members with role-based permissions
- [ ] **Mobile app** — React Native companion app
- [ ] **Zapier integration** — Connect to 5000+ apps

---

## 📄 License

MIT © 2024 — Free to use for personal and commercial projects.
