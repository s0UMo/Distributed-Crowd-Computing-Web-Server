# Distributed Crowd Computing Web Server

A real-time distributed computing coordination platform built with Django + Django Channels. Client devices contribute computational power via WebSockets, and administrators can dispatch calculations to specific devices and monitor contributions through a live dashboard.

Both the client and admin dashboards feature a modern, responsive **Bento Box UI** built with minimal vanilla CSS.

---

## Features

### Client Dashboard (`/`)
- **User Agreement** — First-time visitors must read and accept the terms of agreement before contributing.
- **Top Control Bar** — A bento subgrid displaying the device's generated MAC address, live connection status, and a premium iOS-style switch toggle to start/stop contributing.
- **Segmented Tab Control** — A sleek tab switcher to switch between the Leaderboard and Recent Contributions view.
- **Dynamic Leaderboard** — Real-time contributors ranked by total credits, featuring medal icons for the top three, online/offline styling, and last computation stats.
- **Computation Log** — Console-styled logs tracking task evaluations (operands, operators, results, and time taken in milliseconds) run locally on the device's browser.

### Admin Dashboard (`/admin-dashboard/`)
- **System Overview Cards** — Connected devices count and dashboard connection status.
- **Administrative Controls** — A "Clear Leaderboard" action button that clears device registry database stats and resets credits across the cluster in real time.
- **Device Registry** — Dynamic table listing all active client devices with their MAC, IP, and credit values.
- **Distributed Calculator** — Target select dropdown to pick any active device, input expressions (A + B, A / B, etc.), and dispatch tasks to be computed in that target's browser.

### Persistent Leaderboard Storage
- **PostgreSQL Database** — Powered by Neon PostgreSQL for persistent state storage. Client details, accumulated credits, status, and last tasks remain persistent across server restarts.
- **Auto-Fallbacks** — Gracefully falls back to a local SQLite database if no remote PostgreSQL is configured.

### Credit System
- Successful calculations earn **10 credits**.
- Failed calculations (e.g. division by zero or invalid input) still earn **2 credits** for the attempt.

---

## Technology Stack

| Component            | Technology                                           |
|----------------------|-----------------------------------------------------|
| Backend Framework    | Django 6.0+                                         |
| ASGI Server          | Daphne 4.2+                                         |
| WebSockets           | Django Channels 4.3+                                 |
| Database Driver      | `psycopg2-binary` (PostgreSQL)                      |
| Config Management    | `dj-database-url` & `python-dotenv`                 |
| Frontend UI          | HTML5 + Vanilla CSS Grid/Flexbox (No frameworks)    |

---

## Project Structure

```text
Distributed Crowd Computing Web Server/
├── crowd_computing/              # Django project configuration
│   ├── asgi.py                   # ASGI routing (HTTP + WebSocket)
│   ├── settings.py               # Django settings (loads environment variables)
│   ├── urls.py                   # Project-level URL routing
│   └── wsgi.py                   # WSGI fallback
├── core/                         # Main application
│   ├── migrations/               # Database migration files
│   ├── templates/
│   │   ├── admin.html            # Bento admin dashboard
│   │   └── client.html           # Bento client page
│   ├── static/core/
│   │   ├── css/
│   │   │   ├── admin.css         # Admin dashboard Bento styles
│   │   │   └── client.css        # Client dashboard Bento styles
│   │   └── js/
│   │       ├── admin.js          # Admin WebSocket & calculator scripts
│   │       └── client.js         # Client WebSocket & computation engine
│   ├── consumers.py              # WebSocket consumers (ClientConsumer, AdminConsumer)
│   ├── models.py                 # DeviceStats database model
│   ├── routing.py                # WebSocket routing
│   ├── urls.py                   # HTTP URL routing
│   └── views.py                  # HTTP views
├── .env                          # Local environment settings (tracked)
├── .env.example                  # Environment template
├── db.sqlite3                    # Fallback database
├── manage.py
├── requirements.txt              # Project dependencies
└── README.md
```

---

## Installation & Setup

### Prerequisites
- Python 3.10+
- A hosted PostgreSQL database instance (optional, falls back to SQLite)

### 1. Clone & Install Dependencies
```bash
pip install -r requirements.txt
```

### 2. Configure Environment Variables
The `.env` file is already pre-configured and tracked in the repository. If you need to point to a different database instance, edit the `DATABASE_URL` line inside `.env`:
```env
DATABASE_URL=postgresql://neondb_owner:password@your-pooler-url.neon.tech/neondb?sslmode=require
```

### 3. Run Database Migrations
Apply migrations to build the dynamic device statistics table:
```bash
python manage.py migrate
```

### 4. Verify Setup
Run Django check to verify configurations:
```bash
python manage.py check
```

---

## Running the Application

### Local Development
```bash
python manage.py runserver
```
- Client Page: http://127.0.0.1:8000/
- Admin Page: http://127.0.0.1:8000/admin-dashboard/

### Network / LAN Testing (External Devices)
Run the server binding to `0.0.0.0`:
```bash
python manage.py runserver 0.0.0.0:8000
```
Retrieve your local machine's IP (e.g. `ipconfig` on Windows or `ifconfig` on macOS/Linux), then visit on any phone/tablet/laptop connected to the same network:
- Client Page: `http://<your-machine-ip>:8000/`
- Admin Page: `http://<your-machine-ip>:8000/admin-dashboard/`
