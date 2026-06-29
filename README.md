# Distributed Crowd Computing System

## 1. Introduction
The Distributed Crowd Computing System is a web-based platform that allows multiple client devices to contribute their computational resources to perform distributed tasks. The system follows a client-server architecture where a central server manages tasks and distributes them among connected client devices. Users can participate in computational activities through a web browser and earn credits based on task execution speeds.

The network implements **end-to-end task and result encryption**, a **cryptographic blockchain credit ledger**, and an **administrator trusted-device security scanner** to prevent interception and manipulation.

---

## 2. Security & Cryptography Features

### A. End-to-End Encryption (E2EE)
- **ECDH Key Exchange**: An ephemeral P-256 Elliptic Curve Diffie-Hellman (ECDH) key exchange is negotiated during client WebSocket registration. Both sides derive a 32-byte shared secret.
- **DNA-XOR + AES-CBC-256 Pipeline**: Tasks and result payloads are converted into DNA sequences, XOR scrambled with a blocks-of-SHA-256 generated nucleotide keystream, and encrypted with AES-256-CBC.
- **Inspect Mode**: Raw ciphertext (DNA nucleotide strings) can be inspected in browser Developer Tools (F12 -> Network -> WS) on both the client (`client/`) and admin (`admin/`) WebSockets.
- **Secure Context Fallback**: Web Crypto API requires a secure context (HTTPS/localhost). Plaintext fallback is automatically supported if accessed over unsecured HTTP.

### B. Persistent Blockchain Credit Ledger
- Every reward transaction is recorded in a secure, sequential database ledger.
- Each block contains a timestamp, device MAC, reward value, previous block hash, and self-calculated SHA-256 block hash.
- Real-time cryptographic ledger validation runs at `/blockchain/` and flags any tampered database records instantly.

### C. Trusted Device Scanning (Security Challenge)
- Challenge-response verification system to counter MAC-spoofing.
- Server issues a random `challenge_salt` and clients sign it using `sha256(MAC + salt)`.
- Verified nodes are displayed with a `🛡️ Trusted` badge on the dashboard.

---

## 3. Server Setup & Launchers

The project includes pre-configured automation scripts to set up the virtual environment, install requirements, compile database migrations, and launch the ASGI server.

### Windows (PowerShell / Command Prompt)
- **Standard (HTTP)**: Run `start_server.bat` to launch on port 8000.
- **Secure (HTTPS/SSL)**: Run `start_https_server.bat` to automatically generate self-signed SSL certificates (`cert.pem`, `key.pem`) and run the secure ASGI daemon. Access via `https://localhost:8000/admin-dashboard/`.

### macOS and Linux (Bash Terminal)
First, ensure execution permissions are granted:
```bash
chmod +x start_server.sh start_https_server.sh
```
- **Standard (HTTP)**: Run `./start_server.sh`
- **Secure (HTTPS/SSL)**: Run `./start_https_server.sh`

---

## 4. User Contribution & Time-Based Credit System (Speed Rewards)

To encourage high-performance node contributions, the credit system scales rewards dynamically based on execution times.

### Credit Allocation Formula

- **Successful Computations**:
  $$\text{credit} = \max\left(1, \left\lfloor \frac{\text{task\_weight} \times 10.0}{\text{duration\_ms} + 1.0} \right\rceil\right)$$
  - **Task Weights**:
    - Calculator task: `10`
    - Array statistics task: `max(10, array_length * 2)`
- **Failed Computations**: Flat `2` credits to reward the attempt without permitting exploit farming.

---

## 5. Administrative Dashboard
Accessible at `http://localhost:8000/admin-dashboard/` (or `https://...` if SSL is active):
- **Live Device Registry**: Displays active connections, nicknaming controls, and trust scanner results.
- **Distributed Calculator**: Distribute arithmetic tasks to selected client nodes.
- **Distributed Array Stats**:
  - Requires active nodes corresponding to selected tasks.
  - Choose which parameters to execute (Min, Max, Second Max, Second Min, Count).
  - Use the dice icon button to generate a random 20-integer dataset instantly.
- **System Logs & Status**: Real-time connection feedback with live color-coded indicators.

---

## 6. Client Dashboard
Accessible at `http://localhost:8000/` (or `https://...` if SSL is active):
- **Bento Grid & Mobile Tabs**: Optimized capsule controls for mobile viewports.
- **Friendly Nicknames**: Set custom persistent names saved locally via `localStorage` wrapper.
- **Encryption Footer Status**: Real-time lock badge displaying **ENCRYPTED** (Green) or **UNENCRYPTED** (Red) connection status.
