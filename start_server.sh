#!/bin/bash

# Exit on error
set -e

echo "============================================================"
echo "    Distributed Crowd Computing  |  Server Launcher (Unix)"
echo "============================================================"
echo

# Step 1: Check Python
if ! command -v python3 &> /dev/null; then
    echo "[ERROR] Python 3 is not installed or not in your PATH."
    echo "Please install Python 3 and try again."
    exit 1
fi
PYVER=$(python3 --version)
echo "[  OK  ] Found $PYVER"

# Step 2: Virtual Environment
if [ -d "venv" ]; then
    echo "[  OK  ] Virtual environment 'venv' already exists."
else
    echo "Creating new virtual environment 'venv'..."
    python3 -m venv venv
    echo "[  OK  ] Virtual environment created."
fi

# Step 3: Activate venv
echo "Activating virtual environment..."
source venv/bin/activate
echo "[  OK  ] Virtual environment active."

# Step 4: Dependencies
echo "Installing/updating dependencies..."
pip install --upgrade pip
pip install -r requirements.txt
echo "[  OK  ] Dependencies up to date."

# Step 5: Migrations
echo "Running database migrations..."
python manage.py migrate
echo "[  OK  ] Database is up to date."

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
echo "   Server is starting..."
echo "============================================================"
echo
echo "   Access the dashboard from any device on your network:"
echo "     http://${LOCAL_IP:-localhost}:8000/"
echo
echo "   Press Ctrl+C to stop the server at any time."
echo "============================================================"
echo

# Start server using Daphne or runserver
python manage.py runserver 0.0.0.0:8000 --noreload
