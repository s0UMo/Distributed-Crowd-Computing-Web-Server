let socket = null;
let pendingCalc = null;

// ── Element references ───────────────────────────────────
const deviceCountSpan       = document.getElementById('device-count');
const dashStatusSpan        = document.getElementById('dash-status');
const tbody                 = document.getElementById('device-list-tbody');
const deviceSelect          = document.getElementById('device-select');
const valAInput             = document.getElementById('calc-val-a');
const valBInput             = document.getElementById('calc-val-b');
const opSelect              = document.getElementById('calc-op');
const computeBtn            = document.getElementById('compute-btn');
const calcStatus            = document.getElementById('calc-status');
const clearLeaderboardBtn   = document.getElementById('clear-leaderboard-btn');
const adminLeaderboardTbody = document.getElementById('admin-leaderboard-tbody');

// ── Array Task references & variables ─────────────────────
let activeArrayJob = null;

const arrayInput      = document.getElementById('array-input');
const arrayMinDevice   = document.getElementById('array-min-device');
const arrayMaxDevice   = document.getElementById('array-max-device');
const array2maxDevice  = document.getElementById('array-2max-device');
const array2minDevice  = document.getElementById('array-2min-device');
const arrayCountDevice = document.getElementById('array-count-device');
const arrayWarning     = document.getElementById('array-warning');
const arrayComputeBtn  = document.getElementById('array-compute-btn');
const arrayStatus      = document.getElementById('array-status');

const resMin           = document.getElementById('res-min');
const resMax           = document.getElementById('res-max');
const res2max          = document.getElementById('res-2max');
const res2min          = document.getElementById('res-2min');
const resCount         = document.getElementById('res-count');

const roleSelects = [
    arrayMinDevice,
    arrayMaxDevice,
    array2maxDevice,
    array2minDevice,
    arrayCountDevice
];

// ── Collapsible Cards Generic Handler ─────────────────────
document.querySelectorAll('.card-header-toggle').forEach(header => {
    header.addEventListener('click', () => {
        const card = header.closest('.card');
        const chevron = header.querySelector('.toggle-chevron');
        const content = header.nextElementSibling;

        if (content) {
            const isExpanding = content.classList.contains('hidden');

            if (isExpanding) {
                // Collapse all other cards first (accordion style)
                document.querySelectorAll('.card-header-toggle').forEach(otherHeader => {
                    if (otherHeader !== header) {
                        const otherCard = otherHeader.closest('.card');
                        const otherChevron = otherHeader.querySelector('.toggle-chevron');
                        const otherContent = otherHeader.nextElementSibling;

                        if (otherContent) {
                            otherContent.classList.add('hidden');
                        }
                        if (otherChevron) {
                            otherChevron.classList.add('collapsed');
                        }
                        if (otherCard) {
                            otherCard.classList.add('collapsed');
                        }
                    }
                });

                // Expand this card
                content.classList.remove('hidden');
                if (chevron) {
                    chevron.classList.remove('collapsed');
                }
                if (card) {
                    card.classList.remove('collapsed');
                }
            } else {
                // Collapse this card
                content.classList.add('hidden');
                if (chevron) {
                    chevron.classList.add('collapsed');
                }
                if (card) {
                    card.classList.add('collapsed');
                }
            }
        }
    });
});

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

// ── Admin leaderboard renderer ───────────────────────────
function updateAdminLeaderboard(devices) {
    if (!adminLeaderboardTbody) return;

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

    const activeDevices = devices.filter(d => d.mac !== 'Pending...' && d.channel_name);

    activeDevices.forEach(d => {
        const opt = document.createElement('option');
        opt.value = d.channel_name;
        opt.textContent = `${d.mac} (${d.ip})`;
        if (d.channel_name === prev) opt.selected = true;
        deviceSelect.appendChild(opt);
    });

    // Populate role selectors
    if (arrayMinDevice) {
        roleSelects.forEach(select => {
            const currentVal = select.value;
            select.innerHTML = '<option value="">-- Select Device --</option>';
            activeDevices.forEach(d => {
                const opt = document.createElement('option');
                opt.value = d.channel_name;
                opt.textContent = `${d.mac} (${d.ip})`;
                if (d.channel_name === currentVal) opt.selected = true;
                select.appendChild(opt);
            });
            select.disabled = (activeDevices.length < 5);
        });

        const meetsRequirements = activeDevices.length >= 5;
        arrayWarning.classList.toggle('hidden', meetsRequirements);
        arrayComputeBtn.disabled = !meetsRequirements;
    }
}

// ── Compute button ───────────────────────────────────────
computeBtn.addEventListener('click', () => {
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
clearLeaderboardBtn.addEventListener('click', () => {
    if (!confirm('Are you sure you want to clear the entire leaderboard? This action is irreversible.')) {
        return;
    }

    if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'clear_leaderboard' }));
        alert('Leaderboard clear request sent.');
    } else {
        alert('Error: Dashboard is not connected to server.');
    }
});

// ── Verify Blockchain Button ─────────────────────────────
const verifyBlockchainBtn = document.getElementById('verify-blockchain-btn');
if (verifyBlockchainBtn) {
    verifyBlockchainBtn.addEventListener('click', () => {
        if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'verify_blockchain' }));
        } else {
            alert('Error: Dashboard is not connected to server.');
        }
    });
}

// ── WebSocket connection ─────────────────────────────────
function connectDashboard() {
    const wsProtocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    socket = new WebSocket(`${wsProtocol}//${location.host}/ws/admin/`);

    socket.onopen = () => setDashStatus('Connected', 'status-success');

    socket.onmessage = (e) => {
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
                if (data.task_type === 'array_stat') {
                    handleArrayResult(data);
                } else {
                    if (data.error) {
                        setCalcStatus(`Error from [${data.client_mac}]: ${data.error}`, 'status-error');
                    } else {
                        setCalcStatus(`Device [${data.client_mac}] computed: ${pendingCalc || ''} = ${data.result}`, 'status-success');
                    }
                }
            }
            if (data.type === 'blockchain_verification') {
                if (data.secure) {
                    alert(`✅ Blockchain Ledger Verified!\n\n${data.details}`);
                } else {
                    alert(`🚨 SECURITY ALERT 🚨\n\n${data.details}`);
                }
            }
        } catch (err) {
            console.error('WebSocket message error:', err);
        }
    };

    socket.onclose = () => {
        setDashStatus('Disconnected (Reconnecting...)', 'status-error');
        setTimeout(connectDashboard, 3000);
    };

    socket.onerror = (err) => {
        console.error('WebSocket error:', err);
        socket.close();
    };
}

connectDashboard();

// ── Array Task Compute & Results Handlers ─────────────────
if (arrayComputeBtn) {
    arrayComputeBtn.addEventListener('click', () => {
        const arrayVal = arrayInput.value.trim();
        if (!arrayVal) {
            setArrayStatus('Error: Please enter array elements.', 'status-error');
            return;
        }

        const arr = arrayVal.split(/\s+/).map(Number);
        if (arr.some(isNaN)) {
            setArrayStatus('Error: Please enter a valid space-separated list of numbers.', 'status-error');
            return;
        }

        const minChan = arrayMinDevice.value;
        const maxChan = arrayMaxDevice.value;
        const max2Chan = array2maxDevice.value;
        const min2Chan = array2minDevice.value;
        const countChan = arrayCountDevice.value;

        if (!minChan || !maxChan || !max2Chan || !min2Chan || !countChan) {
            setArrayStatus('Error: Please select a device for every role.', 'status-error');
            return;
        }

        const selectedChannels = [minChan, maxChan, max2Chan, min2Chan, countChan];
        const uniqueChannels = new Set(selectedChannels);
        if (uniqueChannels.size !== 5) {
            setArrayStatus('Error: You must assign a different unique device to each role.', 'status-error');
            return;
        }

        // Reset UI results
        resMin.innerText = '-';
        resMax.innerText = '-';
        res2max.innerText = '-';
        res2min.innerText = '-';
        resCount.innerText = '-';
        resMin.className = 'cell-bold';
        resMax.className = 'cell-bold';
        res2max.className = 'cell-bold';
        res2min.className = 'cell-bold';
        resCount.className = 'cell-bold';

        setArrayStatus('Sending tasks to devices...', 'status-pending');

        activeArrayJob = {
            array: arr,
            array_preview: arrayVal,
            roles: {
                min: { channel: minChan, result: null, error: null, span: resMin },
                max: { channel: maxChan, result: null, error: null, span: resMax },
                second_max: { channel: max2Chan, result: null, error: null, span: res2max },
                second_min: { channel: min2Chan, result: null, error: null, span: res2min },
                count: { channel: countChan, result: null, error: null, span: resCount }
            }
        };

        if (socket && socket.readyState === WebSocket.OPEN) {
            Object.keys(activeArrayJob.roles).forEach(role => {
                const target = activeArrayJob.roles[role].channel;
                socket.send(JSON.stringify({
                    type: 'calculate',
                    target_channel: target,
                    task_type: 'array_stat',
                    stat_type: role,
                    array: arr,
                    array_preview: arrayVal
                }));
            });
        } else {
            setArrayStatus('Error: Dashboard is not connected to server.', 'status-error');
            activeArrayJob = null;
        }
    });
}

function setArrayStatus(text, statusClass) {
    if (arrayStatus) {
        arrayStatus.innerText = text;
        arrayStatus.className = 'calc-status ' + statusClass;
    }
}

function handleArrayResult(data) {
    if (!activeArrayJob) return;

    const role = data.stat_type;
    const roleData = activeArrayJob.roles[role];
    if (!roleData) return;

    if (data.error) {
        roleData.error = data.error;
        roleData.span.innerText = 'Error';
        roleData.span.className = 'cell-bold status-error';
    } else {
        roleData.result = data.result;
        roleData.span.innerText = data.result;
        roleData.span.className = 'cell-bold status-success';
    }

    // Check if all roles are complete
    const roles = Object.keys(activeArrayJob.roles);
    const completed = roles.every(r => activeArrayJob.roles[r].result !== null || activeArrayJob.roles[r].error !== null);

    if (completed) {
        const hasErrors = roles.some(r => activeArrayJob.roles[r].error !== null);
        if (hasErrors) {
            setArrayStatus('Completed with errors.', 'status-error');
        } else {
            setArrayStatus('All tasks computed successfully!', 'status-success');
        }
        activeArrayJob = null;
    }
}
