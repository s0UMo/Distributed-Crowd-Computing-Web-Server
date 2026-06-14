# Distributed Crowd Computing Web Server

A real-time distributed computing coordination platform built with Django Channels. Client devices contribute computational power via WebSocket connections, and administrators can dispatch calculations to specific devices and monitor contributions through a live dashboard.

---

## Features

### Client Page (`/`)
- **User Agreement** — first-time visitors must accept terms before contributing.
- **Contribution Toggle** — slider switch to connect/disconnect the WebSocket at any time.
- **Persistent Identity** — each device gets a randomly-generated MAC address stored in `localStorage`, surviving page refreshes and reconnects.
- **Tabbed Interface** — switch between the **Leaderboard** and **Recent Contributions** views.
- **Dynamic Leaderboard** — real-time table ranked by total credits, with medal icons for top 3 and offline/online indicators.
- **Computation Log** — timestamped list of tasks executed on this device with success/failure status.

### Admin Dashboard (`/admin-dashboard/`)
- **System Overview** — live count of currently connected devices.
- **Device Registry** — table of all active clients showing MAC, IP, and accumulated credits.
- **Distributed Calculator** — select a connected device, enter an arithmetic expression, and dispatch the calculation. The client browser executes the math and returns the result.
- **Auto-Reconnect** — dashboard automatically reconnects to the server if the WebSocket drops.

### Credit System
- Successful calculations earn **10 credits**.
- Failed calculations (e.g. invalid input) still earn **2 credits** for the attempt.
- Credits persist across reconnections (tied to MAC address in server memory).

---

## Technology Stack

| Component       | Technology                                      |
|-----------------|------------------------------------------------|
| Framework       | Django 6.0+                                     |
| ASGI Server     | Daphne 4.2+                                     |
| WebSockets      | Django Channels 4.3+                             |
| Channel Layer   | InMemoryChannelLayer (single-process)            |
| Database        | SQLite (Django internals only)                   |
| Frontend        | HTML5 + Vanilla JavaScript (no CSS frameworks)   |

---

## Project Structure

```text
Distributed Crowd Computing Web Server/
├── crowd_computing/              # Django project configuration
│   ├── asgi.py                   # ASGI routing (HTTP + WebSocket)
│   ├── settings.py               # Django settings
│   ├── urls.py                   # Project-level URL routing
│   └── wsgi.py                   # WSGI fallback
├── core/                         # Main application
│   ├── templates/
│   │   ├── admin.html            # Admin dashboard (device list + calculator)
│   │   └── client.html           # Client page (agreement + leaderboard + log)
│   ├── consumers.py              # WebSocket consumers (ClientConsumer, AdminConsumer)
│   ├── routing.py                # WebSocket URL patterns
│   ├── urls.py                   # HTTP URL patterns
│   └── views.py                  # Page rendering views
├── db.sqlite3
├── manage.py
└── README.md
```

---

## Installation & Setup

### Prerequisites
Python 3.10+

### Install Dependencies
```bash
pip install django channels daphne
```

### Initialize Database
```bash
python manage.py migrate
```

### Verify Configuration
```bash
python manage.py check
```

---

## Running the Application

### Local Testing
```bash
python manage.py runserver
```
- Client: http://127.0.0.1:8000/
- Admin: http://127.0.0.1:8000/admin-dashboard/

### Network Testing (LAN devices)
```bash
python manage.py runserver 0.0.0.0:8000
```
Find your IP with `ipconfig` (Windows) or `ifconfig` (Mac/Linux), then access from any device on the same network:
- Client: `http://<your-ip>:8000/`
- Admin: `http://<your-ip>:8000/admin-dashboard/`
