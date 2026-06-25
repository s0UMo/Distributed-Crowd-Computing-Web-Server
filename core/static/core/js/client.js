let socket = null;

// Safe storage helper with in-memory fallback for mobile WebView / Private Browsing compatibility
const memoryStorage = {};
const safeStorage = {
    getItem(key) {
        try {
            return localStorage.getItem(key) || memoryStorage[key] || null;
        } catch (e) {
            return memoryStorage[key] || null;
        }
    },
    setItem(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (e) {
            // fallback silently
        }
        memoryStorage[key] = value;
    }
};

// ── Element references ───────────────────────────────────
const topControlBar      = document.getElementById('top-control-bar');
const mergedInfoCard     = document.getElementById('merged-info-card');
const macDisplay         = document.getElementById('device-mac');
const statusText         = document.getElementById('status-text');
const statusIcon         = document.getElementById('status-icon');
const toggleCheckbox     = document.getElementById('toggle-contrib-checkbox');
const startBtn           = document.getElementById('start-btn');
const agreementSection   = document.getElementById('agreement-section');
const leaderboardSection = document.getElementById('leaderboard-section');
const taskLogSection     = document.getElementById('task-log-section');
const mobileTabContainer = document.getElementById('mobile-tab-container');
const mobileTabLeaderboard = document.getElementById('mobile-tab-leaderboard');
const mobileTabLog       = document.getElementById('mobile-tab-log');

// ── Mobile tab switching ──────────────────────────────────
if (mobileTabLeaderboard && mobileTabLog) {
    mobileTabLeaderboard.addEventListener('click', () => {
        mobileTabLeaderboard.classList.add('active');
        mobileTabLog.classList.remove('active');
        leaderboardSection.classList.remove('mobile-hidden');
        taskLogSection.classList.add('mobile-hidden');
    });

    mobileTabLog.addEventListener('click', () => {
        mobileTabLog.classList.add('active');
        mobileTabLeaderboard.classList.remove('active');
        leaderboardSection.classList.add('mobile-hidden');
        taskLogSection.classList.remove('mobile-hidden');
    });
}

// ── Visibility helpers ───────────────────────────────────
function show(el) { el.classList.remove('hidden'); }
function hide(el) { el.classList.add('hidden'); }

// ── Leaderboard renderer ─────────────────────────────────
function updateLeaderboardTable(leaderboard) {
    const tbody = document.getElementById('leaderboard-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (leaderboard.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="cell-placeholder">No contributors registered yet.</td></tr>';
        return;
    }

    const medals = ['🥇', '🥈', '🥉'];
    leaderboard.forEach((row, i) => {
        const tr = document.createElement('tr');
        if (row.status === 'Disconnected') tr.className = 'row-offline';

        const rank = i < 3 ? `${medals[i]} ${i + 1}` : `${i + 1}`;
        const offline = row.status === 'Disconnected' ? ' (Offline)' : '';
        const creditClass = row.last_credit > 0 ? 'credit-positive' : '';
        const creditText = row.last_credit > 0 ? '+' + row.last_credit : '0';
        const isSelf = (row.mac === deviceMac);
        
        const displayName = row.nickname && row.nickname !== row.mac ? row.nickname : row.mac;
        const tooltip = `MAC: ${row.mac} | IP: ${row.ip}`;
        const selfText = isSelf ? ' (You)' : '';
        const deviceHtml = `<span title="${tooltip}" onclick="alert('Device: ${displayName}\\nMAC: ${row.mac}\\nIP: ${row.ip}')" style="cursor: help; border-bottom: 1px dotted #ccc;">${displayName}</span>${selfText}${offline}`;

        tr.innerHTML = `
            <td class="cell-center cell-bold">${rank}</td>
            <td class="cell-mono">${deviceHtml}</td>
            <td>${row.last_task}</td>
            <td class="cell-right cell-mono">${row.last_duration}</td>
            <td class="cell-right cell-mono ${creditClass}">${creditText}</td>
            <td class="cell-right cell-mono cell-bold">${row.credits}</td>
        `;
        tbody.appendChild(tr);
    });
}

// ── UI state helper ──────────────────────────────────────
function setUIState(state) {
    const accepted  = (state === 'accepted' || state === 'connected');
    const connected = (state === 'connected');

    accepted ? show(topControlBar)    : hide(topControlBar);
    accepted ? show(mergedInfoCard)   : hide(mergedInfoCard);
    accepted ? hide(agreementSection) : show(agreementSection);
    accepted ? show(mobileTabContainer) : hide(mobileTabContainer);
    
    if (accepted) {
        show(leaderboardSection);
        show(taskLogSection);
        
        // Reset mobile tab states on load
        if (mobileTabLeaderboard && mobileTabLog) {
            mobileTabLeaderboard.classList.add('active');
            mobileTabLog.classList.remove('active');
            leaderboardSection.classList.remove('mobile-hidden');
            taskLogSection.classList.add('mobile-hidden');
        }
    } else {
        hide(leaderboardSection);
        hide(taskLogSection);
    }

    toggleCheckbox.disabled = !accepted;
    toggleCheckbox.checked  = connected;

    statusText.innerText = connected ? 'Connected' : 'Disconnected';
    statusText.className = 'stat-value ' + (connected ? 'status-connected' : 'status-disconnected');
    if (statusIcon) {
        statusIcon.className = 'status-icon ' + (connected ? 'status-connected' : 'status-disconnected');
    }
}

// ── MAC address persistence ──────────────────────────────
function getOrCreateMacAddress() {
    let mac = safeStorage.getItem('device_mac');
    if (!mac) {
        const hex = '0123456789ABCDEF';
        const parts = [];
        for (let i = 0; i < 6; i++) {
            parts.push(hex[Math.floor(Math.random() * 16)] + hex[Math.floor(Math.random() * 16)]);
        }
        mac = parts.join(':');
        safeStorage.setItem('device_mac', mac);
    }
    return mac;
}

const deviceMac = getOrCreateMacAddress();
macDisplay.innerText = deviceMac;

// Nickname handling
const nicknameInput = document.getElementById('device-nickname');
let deviceNickname = safeStorage.getItem('device_nickname') || '';
let registerTimeout = null;

if (nicknameInput) {
    nicknameInput.value = deviceNickname;

    const saveAndSyncNickname = (isImmediate = false) => {
        deviceNickname = nicknameInput.value.trim();
        safeStorage.setItem('device_nickname', deviceNickname);

        if (registerTimeout) {
            clearTimeout(registerTimeout);
            registerTimeout = null;
        }

        if (isImmediate) {
            if (socket && socket.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify({ type: 'register', mac: deviceMac, nickname: deviceNickname }));
            }
        } else {
            registerTimeout = setTimeout(() => {
                if (socket && socket.readyState === WebSocket.OPEN) {
                    socket.send(JSON.stringify({ type: 'register', mac: deviceMac, nickname: deviceNickname }));
                }
            }, 600); // 600ms debounce
        }
    };

    nicknameInput.addEventListener('input', () => {
        saveAndSyncNickname(false);
    });

    nicknameInput.addEventListener('blur', () => {
        saveAndSyncNickname(true);
    });

    nicknameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            nicknameInput.blur();
        }
    });
}

// ── Initial page state ───────────────────────────────────
const hasAccepted = safeStorage.getItem('agreement_accepted') === 'true';
setUIState(hasAccepted ? 'accepted' : 'agreement');

// ── WebSocket lifecycle ──────────────────────────────────
function startContributing() {
    const wsProtocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${location.host}/ws/client/`;

    statusText.innerText = 'Connecting...';
    statusText.className = 'stat-value status-connecting';
    if (statusIcon) {
        statusIcon.className = 'status-icon status-connecting';
    }
    startBtn.disabled = true;
    toggleCheckbox.disabled = true;

    socket = new WebSocket(wsUrl);

    socket.onopen = () => {
        safeStorage.setItem('agreement_accepted', 'true');
        setUIState('connected');
        socket.send(JSON.stringify({ type: 'register', mac: deviceMac, nickname: deviceNickname }));
    };

    socket.onmessage = (e) => {
        try {
            const data = JSON.parse(e.data);
            if (data.type === 'leaderboard') {
                updateLeaderboardTable(data.leaderboard);
            } else if (data.type === 'task') {
                handleTask(data);
            }
        } catch (err) {
            console.error('WebSocket message error:', err);
        }
    };

    socket.onclose = () => {
        setUIState(hasAccepted ? 'accepted' : 'agreement');
        startBtn.disabled = false;
        socket = null;
    };

    socket.onerror = (err) => {
        console.error('WebSocket error:', err);
        setUIState(hasAccepted ? 'accepted' : 'agreement');
        startBtn.disabled = false;
    };
}

// ── Task computation ─────────────────────────────────────
function handleTask(data) {
    const t0 = performance.now();
    let result = null;
    let error = null;
    let taskDesc = '';

    if (data.task_type === 'array_stat') {
        const arr = data.array;
        const statType = data.stat_type;
        const displayName = statType === 'second_max' ? 'Second Maximum' 
                          : statType === 'second_min' ? 'Second Minimum' 
                          : statType.charAt(0).toUpperCase() + statType.slice(1);
        taskDesc = `Array ${displayName}: [${data.array_preview}]`;

        if (!Array.isArray(arr) || arr.length === 0) {
            error = 'Empty or invalid array';
        } else {
            try {
                if (statType === 'min') {
                    let min = arr[0];
                    for (let i = 1; i < arr.length; i++) {
                        if (arr[i] < min) min = arr[i];
                    }
                    result = min;
                } else if (statType === 'max') {
                    let max = arr[0];
                    for (let i = 1; i < arr.length; i++) {
                        if (arr[i] > max) max = arr[i];
                    }
                    result = max;
                } else if (statType === 'second_max') {
                    let firstMax = -Infinity;
                    let secondMax = -Infinity;
                    for (let num of arr) {
                        if (num > firstMax) {
                            secondMax = firstMax;
                            firstMax = num;
                        } else if (num > secondMax && num !== firstMax) {
                            secondMax = num;
                        }
                    }
                    result = secondMax === -Infinity ? null : secondMax;
                    if (result === null) error = 'No second maximum exists';
                } else if (statType === 'second_min') {
                    let firstMin = Infinity;
                    let secondMin = Infinity;
                    for (let num of arr) {
                        if (num < firstMin) {
                            secondMin = firstMin;
                            firstMin = num;
                        } else if (num < secondMin && num !== firstMin) {
                            secondMin = num;
                        }
                    }
                    result = secondMin === Infinity ? null : secondMin;
                    if (result === null) error = 'No second minimum exists';
                } else if (statType === 'count') {
                    result = arr.length;
                } else {
                    error = 'Unsupported stat type: ' + statType;
                }
            } catch (e) {
                error = e.message;
            }
        }
    } else {
        const valA = parseFloat(data.valA);
        const valB = parseFloat(data.valB);
        const op = data.operator;
        taskDesc = `${valA} ${op} ${valB}`;

        if (isNaN(valA) || isNaN(valB)) {
            error = 'Invalid operands';
        } else if (op === '+') { result = valA + valB; }
        else if (op === '-')   { result = valA - valB; }
        else if (op === '*')   { result = valA * valB; }
        else if (op === '/') {
            if (valB === 0) { error = 'Division by zero'; }
            else { result = valA / valB; }
        } else {
            error = 'Unsupported operator: ' + op;
        }
    }

    const duration = Math.round(performance.now() - t0);

    // Update computation log
    const logList = document.getElementById('task-log-list');
    if (logList) {
        const placeholder = logList.querySelector('.task-log-placeholder');
        if (placeholder) logList.innerHTML = '';

        const li = document.createElement('li');
        li.className = 'task-log-item';
        const time = new Date().toLocaleTimeString();
        li.innerHTML = error
            ? `[${time}] <span class="text-error">Failed:</span> ${taskDesc} &rarr; <span class="text-error-detail">${error}</span>`
            : `[${time}] <span class="text-success">Success:</span> ${taskDesc} = <span class="cell-bold">${result}</span>`;
        logList.insertBefore(li, logList.firstChild);
    }

    // Send result back
    const responsePayload = {
        type: 'task_result',
        admin_channel: data.admin_channel,
        result,
        error,
        duration,
    };
    if (data.task_type === 'array_stat' && Array.isArray(data.array)) {
        responsePayload.array_length = data.array.length;
    }
    for (let k in data) {
        if (!['type', 'admin_channel', 'array'].includes(k)) {
            responsePayload[k] = data[k];
        }
    }
    socket.send(JSON.stringify(responsePayload));
}

function stopContributing() {
    if (socket) socket.close();
}

// ── Event listeners ──────────────────────────────────────
startBtn.addEventListener('click', startContributing);
toggleCheckbox.addEventListener('change', function() {
    this.checked ? startContributing() : stopContributing();
});
window.addEventListener('beforeunload', () => {
    if (socket) socket.close();
});
