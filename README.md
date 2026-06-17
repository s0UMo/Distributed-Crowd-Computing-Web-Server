# Technical Project Report

## Distributed Crowd Computing System

### 1. Introduction

The Distributed Crowd Computing System is a web-based platform that allows multiple client devices to contribute their computational resources to perform distributed tasks. The system follows a client-server architecture where a central server manages tasks and distributes them among connected client devices. Users can participate in computational activities through a web browser and earn credits based on successful task completion.

---

## 2. System Requirements

Before running the project, ensure that the following requirements are met:

* Python 3.10 or above must be installed on the system.
* A stable local network connection.
* Google Chrome or any Chromium-based web browser.
* Required project dependencies installed through Python.

### Checking Python Installation

Open Command Prompt (CMD) and run:

```bash
python --version
```

The displayed version should be **Python 3.10 or higher**.

---

## 3. Server Setup and Deployment

### Step 1: Open Project Directory

Navigate to the project repository and open Command Prompt in the project folder.

### Step 2: Install Dependencies

Run the following command:

```bash
pip install -r requirements.txt
```

This command installs all required project dependencies.

### Step 3: Start the Server

Run the server using:

```bash
python manage.py runserver 0.0.0.0:8000
```

The server will start and become accessible over the local network.

### Step 4: Find Server IP Address

To allow clients to connect, identify the server's IPv4 address.

Run:

```bash
ipconfig
```

Locate the **IPv4 Address** of the system.

Example:

```text
192.168.1.21
```

---

## 4. Client Connection Process

To connect a client device to the server:

1. Open Google Chrome or any Chromium-based browser.
2. Enter the server IPv4 address along with the port number.

Example:

```text
http://192.168.1.21:8000
```

3. Access the web application.
4. Read and accept the Terms and Conditions (T&C).
5. After acceptance, the client becomes a participant in the distributed computing network.

---

## 5. User Contribution and Credit System

After joining the platform, users can contribute their device resources to perform computational tasks.

### Leaderboard System

The application maintains a leaderboard displaying registered users based on their contribution credits.

The ranking is associated with the device's hardware MAC address.

### Credit Allocation

| Task Status               | Credits Awarded |
| ------------------------- | --------------- |
| Successful Task Execution | 10 Credits      |
| Failed Task Attempt       | 2 Credits       |

This credit-based system encourages active participation and rewards successful computation.

---

# 6. Administration Dashboard

The system provides an administrative dashboard for monitoring connected users and managing distributed tasks.

### Accessing the Dashboard

Open a browser on the server machine and navigate to:

```text
http://localhost:8000/admin-dashboard
```

The dashboard displays:

* Number of connected users
* Active client devices
* Running tasks
* System statistics

The administrator can assign and monitor tasks through this interface.

---

# 7. Types of Distributed Tasks

The system currently supports two types of computational tasks.

## A. Distributed Calculator

The administrator can assign basic arithmetic operations to connected client devices.

Supported operations include:

* Addition
* Subtraction
* Multiplication
* Division

The computation is distributed among available client devices, reducing processing load on the server.

---

## B. Array Statistics Distributor

This is a multi-device distributed task that requires at least **five unique client devices**.

### Working Procedure

1. The administrator inputs an array of numbers.
2. The system divides the task among connected devices.
3. Different devices calculate different statistical parameters.

Examples include:

* Minimum element in the array
* Maximum element in the array
* Second maximum element
* Second minimum element
* Total number of array elements

The results are collected and combined by the server to generate the final output.

---

# 8. Conclusion

The Distributed Crowd Computing System demonstrates the practical implementation of distributed computing using a client-server model. By utilizing the computational resources of multiple connected devices, the system efficiently executes tasks while promoting collaborative participation through a credit-based reward mechanism. The administrative dashboard further enhances system management by enabling task distribution and real-time monitoring of connected clients.