# Distributed Crowd Computing Coordination Website

This project implements a distributed crowd computing coordination server using Django and Django Channels for real-time WebSockets. It allows users to register their devices to contribute computational power (simulated via open connections) and administrators to monitor connected devices in real time with zero page refreshes.

---

## Features

### 1. Client Page (`/`)
- Displays a **User Agreement** detailing crowd computing terms.
- Includes an **Accept & Start Contributing** toggle button.
- Uses native JavaScript WebSockets to connect to the coordination server.
- Generates a unique, persistent device MAC address stored in `localStorage` to identify the device.
- Gracefully closes connections on button toggle or window unload.

### 2. Admin Dashboard (`/admin-dashboard/`)
- Displays the live number of active devices: **"Current Connected Devices: [X]"**.
- Shows a real-time **Device Registry Table** listing the **MAC Address** and **IP Address** of every active client.
- Automatically receives updates via WebSockets and updates the table and count instantly without reloading.
- Pre-loads initial active device data server-side during the initial HTML fetch to ensure zero visual delay on load.

---

## Technology Stack
- **Framework**: Django 6.0+
- **ASGI Server**: Daphne 4.2+ (replaces WSGI during runserver to handle WebSockets)
- **WebSockets**: Django Channels 4.3+
- **Channel Layer**: InMemoryChannelLayer (single-process in-memory router)
- **Database**: SQLite (used for Django internal app migration structures)
- **Frontend**: Functional HTML5 and Vanilla JavaScript (No CSS frameworks required)

---

## Project Structure

```text
Distributed Crowd Computing Web Server/
│
├── crowd_computing/              # Project Configuration Directory
│   ├── __init__.py
│   ├── asgi.py                   # Protocol routing for HTTP & WebSockets
│   ├── settings.py               # Settings (Daphne, Channels, ALLOWED_HOSTS)
│   ├── urls.py                   # Project-level routing
│   └── wsgi.py
│
├── core/                         # Core Application Directory
│   ├── templates/                # HTML Templates
│   │   ├── admin.html            # Admin dashboard with live updating table
│   │   └── client.html           # Client page with agreement & socket toggle
│   ├── __init__.py
│   ├── apps.py
│   ├── consumers.py              # WebSocket consumers (Client & Admin)
│   ├── routing.py                # WebSocket URL routing patterns
│   ├── urls.py                   # App-level HTTP routing
│   └── views.py                  # Page rendering views
│
├── db.sqlite3                    # Local SQLite Database
├── manage.py                     # Django management script
└── README.md                     # Documentation file
```

---

## Installation & Setup

### 1. Prerequisites
Ensure you have Python 3.10+ installed on your computer.

### 2. Install Dependencies
Run the following command to install Django, Channels, and Daphne in your active environment:
```powershell
python -m pip install django channels daphne
```

### 3. Initialize Database
Initialize the database tables (required for session/auth checks):
```powershell
python manage.py migrate
```

### 4. Verify Configuration
Ensure everything is correctly configured by running the system checks:
```powershell
python manage.py check
```

---

## Running the Application

### Option A: Local Host Testing (PC Only)
To run and test solely on your computer, start the server using:
```powershell
python manage.py runserver
```
- Client Page: [http://127.0.0.1:8000/](http://127.0.0.1:8000/)
- Admin Dashboard: [http://127.0.0.1:8000/admin-dashboard/](http://127.0.0.1:8000/admin-dashboard/)

---

### Option B: Local Network Testing (Phone / External Devices)
To access the website from a mobile phone or another device on the same local network:

1. **Start the Server Bound to `0.0.0.0`**:
   ```powershell
   python manage.py runserver 0.0.0.0:8000
   ```
2. **Find Your Computer's Network IP Address**:
   Run `ipconfig` on Windows (or `ifconfig` on Linux/macOS) and look for your IPv4 address under your active network adapter (e.g., `192.168.1.33`).
3. **Connect Your Phone**:
   Ensure your phone is on the **same Wi-Fi network** as the server.
4. **Access the Pages on Your Phone's Browser**:
   - Client Page: `http://<your-computer-ip>:8000/` (e.g., `http://192.168.1.33:8000/`)
   - Admin Dashboard: `http://<your-computer-ip>:8000/admin-dashboard/` (e.g., `http://192.168.1.33:8000/admin-dashboard/`)
