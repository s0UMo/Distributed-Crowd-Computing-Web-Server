let socket = null;
let pendingCalc = null;

// ── Element references ───────────────────────────────────
const deviceCountSpan = document.getElementById('device-count');
const dashStatusSpan  = document.getElementById('dash-status');
const tbody           = document.getElementById('device-list-tbody');
const deviceSelect    = document.getElementById('device-select');
const valAInput       = document.getElementById('calc-val-a');
const valBInput       = document.getElementById('calc-val-b');
const opSelect        = document.getElementById('calc-op');
const computeBtn      = document.getElementById('compute-btn');
const calcStatus      = document.getElementById('calc-status');
const clearLeaderboardBtn = document.getElementById('clear-leaderboard-btn');
const adminLeaderboardTbody = document.getElementById('admin-leaderboard-tbody');

// ── Status helpers ───────────────────────────────────────
function setCalcStatus(text, statusClass) {
    calcStatus.innerText = text;
    calcStatus.className = 'calc-status ' + statusClass;
}

function setDashStatus(text, statusClass) {
    dashStatusSpan.innerText = text;
    dashStatusSpan.className = 'stat-value ' + statusClass;
}

// ── Device table renderer ────────────────────────────────
function updateDeviceTable(devices) {
    deviceCountSpan.innerText = devices.length;
    tbody.innerHTML = '';

    if (devices.length === 0) {
        tbody.innerHTML = '<tr><td class="cell-placeholder">No devices currently connected.</td></tr>';
        return;
    }

    devices.forEach(d => {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td class="cell-mono">${d.mac} (${d.ip}) [Credits: ${d.credits || 0}]</td>`;
        tbody.appendChild(tr);
    });
}

function updateAdminLeaderboard(devices) {
    if (!adminLeaderboardTbody) return;
    
    // Sort devices by total credits descending
    const sorted = [...devices].sort((a, b) => (b.credits || 0) - (a.credits || 0));
    adminLeaderboardTbody.innerHTML = '';

    if (sorted.length === 0) {
        adminLeaderboardTbody.innerHTML = '<tr><td colspan="3" class="cell-placeholder">No device history.</td></tr>';
        return;
    }

    const medals = ['🥇 1', '🥈 2', '🥉 3'];
    sorted.forEach((d, i) => {
        const tr = document.createElement('tr');
        const rank = i < 3 ? medals[i] : `${i + 1}`;
        tr.innerHTML = `
            <td class="cell-center cell-bold">${rank}</td>
            <td class="cell-mono">${d.mac}</td>
            <td class="cell-right cell-mono cell-bold">${d.credits || 0}</td>
        `;
        adminLeaderboardTbody.appendChild(tr);
    });
}

// ── Device select dropdown ───────────────────────────────
function updateDeviceSelect(devices) {
    const prev = deviceSelect.value;
    deviceSelect.innerHTML = '<option value="">-- Select Device --</option>';

    devices.forEach(d => {
        if (d.mac !== 'Pending...' && d.channel_name) {
            const opt = document.createElement('option');
            opt.value = d.channel_name;
            opt.textContent = `${d.mac} (${d.ip})`;
            if (d.channel_name === prev) opt.selected = true;
            deviceSelect.appendChild(opt);
        }
    });
}

// ── Compute button ───────────────────────────────────────
computeBtn.addEventListener('click', function() {
    const target = deviceSelect.value;
    const valA = valAInput.value;
    const valB = valBInput.value;
    const op = opSelect.value;

    if (!target) {
        setCalcStatus('Error: Please select a device first.', 'status-error');
        return;
    }
    if (valA === '' || valB === '') {
        setCalcStatus('Error: Please enter both operands.', 'status-error');
        return;
    }

    pendingCalc = `${valA} ${op} ${valB}`;
    setCalcStatus(`Sending task [${pendingCalc}] to device...`, 'status-pending');

    if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({
            type: 'calculate',
            target_channel: target,
            valA, valB, operator: op,
        }));
    } else {
        setCalcStatus('Error: Dashboard is not connected to server.', 'status-error');
    }
});

// ── Clear Leaderboard Button ─────────────────────────────
if (clearLeaderboardBtn) {
    clearLeaderboardBtn.addEventListener('click', function() {
        if (!confirm('Are you sure you want to clear the entire leaderboard database? This action is irreversible.')) {
            return;
        }

        if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({
                type: 'clear_leaderboard'
            }));
            alert('Leaderboard clear request sent.');
        } else {
            alert('Error: Dashboard is not connected to server.');
        }
    });
}

// ── WebSocket connection ─────────────────────────────────
function connectDashboard() {
    const wsProtocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    socket = new WebSocket(`${wsProtocol}//${location.host}/ws/admin/`);

    socket.onopen = function() {
        setDashStatus('Connected', 'status-success');
    };

    socket.onmessage = function(e) {
        try {
            const data = JSON.parse(e.data);
            if (data.devices !== undefined) {
                updateDeviceTable(data.devices);
                updateDeviceSelect(data.devices);
            }
            if (data.leaderboard !== undefined) {
                updateAdminLeaderboard(data.leaderboard);
            }
            if (data.type === 'calculation_result') {
                if (data.error) {
                    setCalcStatus(`Error from [${data.client_mac}]: ${data.error}`, 'status-error');
                } else {
                    setCalcStatus(`Device [${data.client_mac}] computed: ${pendingCalc || ''} = ${data.result}`, 'status-success');
                }
            }
        } catch (err) {
            console.error('WebSocket message error:', err);
        }
    };

    socket.onclose = function() {
        setDashStatus('Disconnected (Reconnecting...)', 'status-error');
        setTimeout(connectDashboard, 3000);
    };

    socket.onerror = function(err) {
        console.error('WebSocket error:', err);
        socket.close();
    };
}

connectDashboard();
