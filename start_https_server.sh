#!/bin/bash

# Exit on error
set -e

echo "============================================================"
echo "    Distributed Crowd Computing  |  HTTPS Launcher (Unix)"
echo "============================================================"
echo

# Check if venv exists
if [ ! -d "venv" ]; then
    echo "[ERROR] Virtual environment 'venv' not found. Please run ./start_server.sh first."
    exit 1
fi

source venv/bin/activate

# Generate SSL certs if missing
if [ ! -f "cert.pem" ] || [ ! -f "key.pem" ]; then
    echo "[*] SSL Certificate or Key not found. Generating self-signed keys..."
    python generate_cert.py
fi

if [ ! -f "cert.pem" ]; then
    echo "[ERROR] Failed to generate SSL cert.pem. Exiting."
    exit 1
fi

# Detect local IP address (works on Linux and macOS)
LOCAL_IP=""
if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    LOCAL_IP=$(ipconfig getifaddr en0 || ipconfig getifaddr en1 || echo "localhost")
else
    # Linux
    LOCAL_IP=$(hostname -I | awk '{print $1}' || echo "localhost")
fi

echo
echo "============================================================"
echo "  Daphne is starting over HTTPS (SSL)..."
echo "============================================================"
echo
echo "  Access the dashboard securely:"
echo "    - On this machine:  https://localhost:8000/admin-dashboard/"
echo "    - On local network: https://${LOCAL_IP:-localhost}:8000/admin-dashboard/"
echo
echo "  Note: Since this is a self-signed certificate, your browser"
echo "        will display a warning. You can safely click:"
echo "        \"Advanced\" -> \"Proceed to ... (unsafe)\" to continue."
echo "============================================================"
echo

# Start daphne over SSL
daphne -e ssl:8000:privateKey=key.pem:certKey=cert.pem crowd_computing.asgi:application
