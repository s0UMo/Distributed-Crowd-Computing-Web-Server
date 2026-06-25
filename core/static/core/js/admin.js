let socket = null;
let pendingCalc = null;
let lastDevices = [];

// ── Element references ───────────────────────────────────
const deviceCountSpan       = document.getElementById('device-count');
const dashStatusSpan        = document.getElementById('dash-status');
const statusIcon            = document.getElementById('status-icon');
const tbody                 = document.getElementById('device-list-tbody');
const deviceSelect          = document.getElementById('device-select');
const valAInput             = document.getElementById('calc-val-a');
const valBInput             = document.getElementById('calc-val-b');
const opSelect              = document.getElementById('calc-op');
const computeBtn            = document.getElementById('compute-btn');
const calcStatus            = document.getElementById('calc-status');
const calcResultExpr        = document.getElementById('calc-result-expr');
const calcResultVal         = document.getElementById('calc-result-val');
const clearLeaderboardBtn   = document.getElementById('clear-leaderboard-btn');
const adminLeaderboardTbody = document.getElementById('admin-leaderboard-tbody');
const adminLeaderboardEmptyState = document.getElementById('admin-leaderboard-empty-state');
const adminLeaderboardTableContainer = document.getElementById('admin-leaderboard-table-container');

// ── Join Network references ──────────────────────────────
const joinLinkLabel        = document.getElementById('join-link-label');
const generateQrBtn        = document.getElementById('generate-qr-btn');
const qrCodeContainer      = document.getElementById('qr-code-container');
const qrCodeImg            = document.getElementById('qr-code-img');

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

const arrayMinEnable   = document.getElementById('array-min-enable');
const arrayMaxEnable   = document.getElementById('array-max-enable');
const array2maxEnable  = document.getElementById('array-2max-enable');
const array2minEnable  = document.getElementById('array-2min-enable');
const arrayCountEnable = document.getElementById('array-count-enable');

const roleConfig = [
    { select: arrayMinDevice, checkbox: arrayMinEnable, role: 'min', span: resMin },
    { select: arrayMaxDevice, checkbox: arrayMaxEnable, role: 'max', span: resMax },
    { select: array2maxDevice, checkbox: array2maxEnable, role: 'second_max', span: res2max },
    { select: array2minDevice, checkbox: array2minEnable, role: 'second_min', span: res2min },
    { select: arrayCountDevice, checkbox: arrayCountEnable, role: 'count', span: resCount }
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
    if (statusIcon) {
        statusIcon.className = 'stat-icon ' + statusClass;
    }
}

// ── Device table renderer ────────────────────────────────
function updateDeviceTable(devices) {
    deviceCountSpan.innerText = devices.length;
    tbody.innerHTML = '';

    const emptyState = document.getElementById('registry-empty-state');
    const tableContainer = document.getElementById('device-table-container');

    if (devices.length === 0) {
        if (emptyState) emptyState.classList.remove('hidden');
        if (tableContainer) tableContainer.classList.add('hidden');
        return;
    } else {
        if (emptyState) emptyState.classList.add('hidden');
        if (tableContainer) tableContainer.classList.remove('hidden');
    }

    devices.forEach(d => {
        const tr = document.createElement('tr');
        const displayName = d.nickname && d.nickname !== d.mac ? d.nickname : d.mac;
        const tooltip = `MAC: ${d.mac}`;
        const deviceHtml = `<span title="${tooltip}" onclick="alert('Device: ${displayName}\\nMAC: ${d.mac}')" style="cursor: help; border-bottom: 1px dotted #ccc;">${displayName}</span>`;
        tr.innerHTML = `<td class="cell-mono">${deviceHtml} (${d.ip}) [Credits: ${d.credits || 0}]</td>`;
        tbody.appendChild(tr);
    });
}

// ── Admin leaderboard renderer ───────────────────────────
function getTrophySvg(rank) {
    let colorClass = '';
    if (rank === 1) colorClass = 'trophy-gold';
    else if (rank === 2) colorClass = 'trophy-silver';
    else if (rank === 3) colorClass = 'trophy-bronze';
    else return '';

    return `<svg class="trophy-icon ${colorClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 14V17M12 14C9.58104 14 7.56329 12.2822 7.10002 10M12 14C14.419 14 16.4367 12.2822 16.9 10M17 5H19.75C19.9823 5 20.0985 5 20.1951 5.01921C20.5918 5.09812 20.9019 5.40822 20.9808 5.80491C21 5.90151 21 6.01767 21 6.25C21 6.94698 21 7.29547 20.9424 7.58527C20.7056 8.77534 19.7753 9.70564 18.5853 9.94236C18.2955 10 17.947 10 17.25 10H17H16.9M7 5H4.25C4.01767 5 3.90151 5 3.80491 5.01921C3.40822 5.09812 3.09812 5.40822 3.01921 5.80491C3 5.90151 3 6.01767 3 6.25C3 6.94698 3 7.29547 3.05764 7.58527C3.29436 8.77534 4.22466 9.70564 5.41473 9.94236C5.70453 10 6.05302 10 6.75 10H7H7.10002M12 17C12.93 17 13.395 17 13.7765 17.1022C14.8117 17.3796 15.6204 18.1883 15.8978 19.2235C16 19.605 16 20.07 16 21H8C8 20.07 8 19.605 8.10222 19.2235C8.37962 18.1883 9.18827 17.3796 10.2235 17.1022C10.605 17 11.07 17 12 17ZM7.10002 10C7.03443 9.67689 7 9.34247 7 9V4.57143C7 4.03831 7 3.77176 7.09903 3.56612C7.19732 3.36201 7.36201 3.19732 7.56612 3.09903C7.77176 3 8.03831 3 8.57143 3H15.4286C15.9617 3 16.2282 3 16.4339 3.09903C16.638 3.19732 16.8027 3.36201 16.901 3.56612C17 3.77176 17 4.03831 17 4.57143V9C17 9.34247 16.9656 9.67689 16.9 10"/>
    </svg>`;
}

function updateAdminLeaderboard(devices) {
    if (!adminLeaderboardTbody) return;

    const sorted = [...devices].sort((a, b) => (b.credits || 0) - (a.credits || 0));
    adminLeaderboardTbody.innerHTML = '';

    if (sorted.length === 0) {
        if (adminLeaderboardEmptyState) adminLeaderboardEmptyState.classList.remove('hidden');
        if (adminLeaderboardTableContainer) adminLeaderboardTableContainer.classList.add('hidden');
        return;
    }

    if (adminLeaderboardEmptyState) adminLeaderboardEmptyState.classList.add('hidden');
    if (adminLeaderboardTableContainer) adminLeaderboardTableContainer.classList.remove('hidden');

    sorted.forEach((d, i) => {
        const tr = document.createElement('tr');
        const rankNum = i + 1;
        const rank = rankNum <= 3 ? getTrophySvg(rankNum) : `${rankNum}`;
        const displayName = d.nickname && d.nickname !== d.mac ? d.nickname : d.mac;
        const tooltip = `MAC: ${d.mac}`;
        const deviceHtml = `<span title="${tooltip}" onclick="alert('Device: ${displayName}\\nMAC: ${d.mac}')" style="cursor: help; border-bottom: 1px dotted #ccc;">${displayName}</span>`;
        tr.innerHTML = `
            <td class="cell-center cell-bold">${rank}</td>
            <td class="cell-mono">${deviceHtml}</td>
            <td class="cell-right cell-mono cell-bold">${d.credits || 0}</td>
        `;
        adminLeaderboardTbody.appendChild(tr);
    });
}

// ── Array requirements validation ────────────────────────
function validateArrayRequirements() {
    if (!arrayMinDevice) return;

    const activeDevices = lastDevices.filter(d => d.mac !== 'Pending...' && d.channel_name);
    
    // Count active checked tasks
    const checkedRoles = roleConfig.filter(cfg => cfg.checkbox.checked);
    const requiredCount = checkedRoles.length;

    // Update disabled state for select dropdowns and adjust row opacity
    roleConfig.forEach(cfg => {
        const isChecked = cfg.checkbox.checked;
        const isDisabled = !isChecked || activeDevices.length === 0;
        cfg.select.disabled = isDisabled;
        
        const wrapper = cfg.select.closest('.calc-field-row');
        if (wrapper) {
            wrapper.style.opacity = isChecked ? '1' : '0.5';
        }
    });

    if (requiredCount === 0) {
        arrayWarning.innerHTML = `
            <svg class="warning-badge-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
            <span>Check at least 1 task</span>
        `;
        arrayWarning.classList.remove('hidden');
        arrayComputeBtn.disabled = true;
        return;
    }

    const meetsRequirements = activeDevices.length >= requiredCount;
    if (!meetsRequirements) {
        arrayWarning.innerHTML = `
            <svg class="warning-badge-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
            <span>Requires ${requiredCount} devices (have ${activeDevices.length})</span>
        `;
        arrayWarning.classList.remove('hidden');
        arrayComputeBtn.disabled = true;
    } else {
        arrayWarning.classList.add('hidden');
        arrayComputeBtn.disabled = false;
    }
}

// Register checkbox change listeners
if (arrayMinDevice) {
    roleConfig.forEach(cfg => {
        cfg.checkbox.addEventListener('change', () => {
            validateArrayRequirements();
        });
    });
}

// ── Device select dropdown ───────────────────────────────
function updateDeviceSelect(devices) {
    lastDevices = devices;
    const prev = deviceSelect.value;
    deviceSelect.innerHTML = '<option value="">Select Device</option>';

    const activeDevices = devices.filter(d => d.mac !== 'Pending...' && d.channel_name);

    activeDevices.forEach(d => {
        const opt = document.createElement('option');
        opt.value = d.channel_name;
        const displayName = d.nickname && d.nickname !== d.mac ? d.nickname : d.mac;
        opt.textContent = `${displayName} (${d.ip})`;
        if (d.channel_name === prev) opt.selected = true;
        deviceSelect.appendChild(opt);
    });

    // Populate role selectors
    if (arrayMinDevice) {
        roleConfig.forEach(cfg => {
            const currentVal = cfg.select.value;
            cfg.select.innerHTML = '<option value="">Select Device</option>';
            activeDevices.forEach(d => {
                const opt = document.createElement('option');
                opt.value = d.channel_name;
                const displayName = d.nickname && d.nickname !== d.mac ? d.nickname : d.mac;
                opt.textContent = `${displayName} (${d.ip})`;
                if (d.channel_name === currentVal) opt.selected = true;
                cfg.select.appendChild(opt);
            });
        });

        validateArrayRequirements();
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
        if (calcResultExpr) calcResultExpr.innerText = '-';
        if (calcResultVal) calcResultVal.innerText = '-';
        return;
    }
    if (valA === '' || valB === '') {
        setCalcStatus('Error: Please enter both operands.', 'status-error');
        if (calcResultExpr) calcResultExpr.innerText = '-';
        if (calcResultVal) calcResultVal.innerText = '-';
        return;
    }

    pendingCalc = `${valA} ${op} ${valB}`;
    setCalcStatus(`Sending task [${pendingCalc}] to device...`, 'status-pending');
    if (calcResultExpr) {
        calcResultExpr.innerText = pendingCalc;
        calcResultExpr.className = 'result-value';
    }
    if (calcResultVal) {
        calcResultVal.innerText = '-';
        calcResultVal.className = 'result-value';
    }

    if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({
            type: 'calculate',
            target_channel: target,
            valA, valB, operator: op,
        }));
    } else {
        setCalcStatus('Error: Dashboard is not connected to server.', 'status-error');
        if (calcResultVal) {
            calcResultVal.innerText = 'Error';
            calcResultVal.className = 'result-value status-error';
        }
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
                        if (calcResultVal) {
                            calcResultVal.innerText = 'Error';
                            calcResultVal.className = 'result-value status-error';
                        }
                    } else {
                        setCalcStatus(`Device [${data.client_mac}] computed successfully!`, 'status-success');
                        if (calcResultExpr) {
                            calcResultExpr.innerText = pendingCalc || `${data.valA} ${data.operator} ${data.valB}`;
                        }
                        if (calcResultVal) {
                            calcResultVal.innerText = data.result;
                            calcResultVal.className = 'result-value status-success';
                        }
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

        const checkedConfig = roleConfig.filter(cfg => cfg.checkbox.checked);
        if (checkedConfig.length === 0) {
            setArrayStatus('Error: Please select at least one task to compute.', 'status-error');
            return;
        }

        // Validate that a device is selected for all checked tasks
        const missingDevice = checkedConfig.some(cfg => !cfg.select.value);
        if (missingDevice) {
            setArrayStatus('Error: Please select a device for every checked role.', 'status-error');
            return;
        }

        // Validate that selected devices are unique
        const selectedChannels = checkedConfig.map(cfg => cfg.select.value);
        const uniqueChannels = new Set(selectedChannels);
        if (uniqueChannels.size !== checkedConfig.length) {
            setArrayStatus('Error: You must assign a different unique device to each checked role.', 'status-error');
            return;
        }

        // Reset UI results: set checked ones to '-' and unchecked to 'Skipped'
        roleConfig.forEach(cfg => {
            if (cfg.checkbox.checked) {
                cfg.span.innerText = '-';
                cfg.span.className = 'cell-bold';
            } else {
                cfg.span.innerText = 'Skipped';
                cfg.span.className = 'cell-bold status-idle';
            }
        });

        setArrayStatus('Sending tasks to devices...', 'status-pending');

        activeArrayJob = {
            array: arr,
            array_preview: arrayVal,
            roles: {}
        };

        checkedConfig.forEach(cfg => {
            activeArrayJob.roles[cfg.role] = {
                channel: cfg.select.value,
                result: null,
                error: null,
                span: cfg.span
            };
        });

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

// ── Array auto-generator button ──────────────────────────
const generateArrayBtn = document.getElementById('generate-array-btn');
if (generateArrayBtn) {
    generateArrayBtn.addEventListener('click', () => {
        const arr = [];
        for (let i = 0; i < 20; i++) {
            // Generate random integers between 1 and 100
            arr.push(Math.floor(Math.random() * 100) + 1);
        }
        arrayInput.value = arr.join(' ');
        
        // Trigger input event to clear any warning states
        arrayInput.dispatchEvent(new Event('input'));
    });
}

// ── Join Network Card Logic ───────────────────────────────
if (joinLinkLabel) {
    const joinUrl = `${window.location.protocol}//${window.location.host}/`;
    joinLinkLabel.innerText = joinUrl;

    if (generateQrBtn && qrCodeContainer && qrCodeImg) {
        generateQrBtn.addEventListener('click', () => {
            if (qrCodeContainer.style.display === 'block') {
                qrCodeContainer.style.display = 'none';
            } else {
                const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(joinUrl)}`;
                qrCodeImg.src = qrUrl;
                qrCodeContainer.style.display = 'block';
            }
        });
    }
}
