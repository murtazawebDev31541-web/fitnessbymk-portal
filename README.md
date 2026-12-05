# 🏋️ fit_nessbymk - Fitness Coaching Portal & Client Intake CRM

Welcome to the official fitness coaching portal for **Murtaza Khan (@fit_nessbymk)** — IFCA Certified Personal Trainer at **Omi Fitness Academy**.

---

## 🌟 Key Features

1. **Branded Visual Experience**:
   - High-energy dark gym aesthetic with electric accents.
   - Built-in profile picture and highlight reels downloaded directly from Instagram (`Trained hard 💪`, `Reflection ✨`, `Consistent 🔁`, `Quote's`, `fit & fun`).
   - Slogan: *"YOUR FITNESS, MY COMMITMENT."*
   - Direct integration with Instagram (`@fit_nessbymk`) and YouTube (`@fit_nessbymk`).

2. **Client Intake Assessment (PostgreSQL Backed)**:
   - Client full name, WhatsApp/Phone, Email, Age, Gender.
   - Primary Goal (Fat Loss & Shred, Lean Muscle Mass, Body Recomp, Strength, Custom Diet).
   - Current Weight & Target Goal Weight (kg), Height.
   - Coaching Mode (Online Coaching, In-Gym Physical Training @omi.fitness.academy, Diet Only, Hybrid).
   - Experience level, Preferred training days/week, Dietary preferences.
   - Injuries / Medical conditions & Custom notes.
   - Coach Murtaza personally formulates caloric/macro targets and customized workout splits.
   - Instant WhatsApp fast-track button pre-filling the client's information to Coach Murtaza!

3. **Coach CRM Dashboard (`/coach.html`)**:
   - Confidential PIN Protection (configured securely in `.env`).
   - Real-time PostgreSQL database health indicator & one-click reconnect.
   - Lead counters: Total Leads, New Inquiries, Under Review, Active Coaching Clients.
   - Filter & Search across all client submissions.
   - Direct 1-Click WhatsApp messaging to clients.
   - Full assessment modal view.
   - Status updates saved directly to the database.
   - **CSV Export** for client records.

4. **Resilient Dual Storage Architecture**:
   - Automatically connects to PostgreSQL using the credentials in `.env`.
   - If PostgreSQL is temporarily stopped or credentials are not yet entered, the server automatically captures every inquiry in a resilient local cache without losing data, and syncs all leads to PostgreSQL as soon as it comes online!

---

## 🚀 Quick Start Guide

### 1. Start the Server

```powershell
npm start
```
*(or run `node server.js`)*

The server will be live at:
- **Client Coaching Portal**: [http://localhost:3000](http://localhost:3000)
- **Coach CRM Dashboard**: [http://localhost:3000/coach.html](http://localhost:3000/coach.html)

---

## 🗄️ PostgreSQL Database Setup

The application is configured to connect to PostgreSQL via `.env`:

```env
PORT=3000
PGHOST=127.0.0.1
PGPORT=5432
PGDATABASE=fitnessbymk
PGUSER=postgres
PGPASSWORD=postgres
COACH_PIN=your_confidential_pin_here
```

### Steps to create the database in pgAdmin 4 or psql:

1. Open **pgAdmin 4** (installed on your PC) or `psql`.
2. Connect to your PostgreSQL server.
3. Create a database named `fitnessbymk`:
   ```sql
   CREATE DATABASE fitnessbymk;
   ```
4. Update the `PGPASSWORD` or `PGUSER` in your `.env` file to match your PostgreSQL credentials.
5. Run the initialization script (or simply restart the server):
   ```powershell
   npm run db:init
   ```
   The tables (`client_intakes`, `coaching_programs`, `client_checkins`) and sample seed leads will be created automatically!
