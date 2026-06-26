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
const clientLeaderboardEmptyState = document.getElementById('client-leaderboard-empty-state');
const clientLeaderboardTableContainer = document.getElementById('client-leaderboard-table-container');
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

function updateLeaderboardTable(leaderboard) {
    const tbody = document.getElementById('leaderboard-tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (leaderboard.length === 0) {
        if (clientLeaderboardEmptyState) clientLeaderboardEmptyState.classList.remove('hidden');
        if (clientLeaderboardTableContainer) clientLeaderboardTableContainer.classList.add('hidden');
        return;
    }

    if (clientLeaderboardEmptyState) clientLeaderboardEmptyState.classList.add('hidden');
    if (clientLeaderboardTableContainer) clientLeaderboardTableContainer.classList.remove('hidden');

    leaderboard.forEach((row, i) => {
        const tr = document.createElement('tr');
        if (row.status === 'Disconnected') tr.className = 'row-offline';

        const rankNum = i + 1;
        const rank = rankNum <= 3 ? getTrophySvg(rankNum) : `${rankNum}`;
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

function updateEncryptionStatusUI(isEncrypted) {
    const unencryptedEl = document.getElementById('encryption-status-unencrypted');
    const encryptedEl = document.getElementById('encryption-status-encrypted');
    if (unencryptedEl && encryptedEl) {
        if (isEncrypted) {
            unencryptedEl.style.display = 'none';
            encryptedEl.style.display = 'inline-flex';
        } else {
            unencryptedEl.style.display = 'inline-flex';
            encryptedEl.style.display = 'none';
        }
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

        const registerPayload = {
            type: 'register',
            mac: deviceMac,
            nickname: deviceNickname
        };
        if (clientPublicKeyPem) {
            registerPayload.public_key = clientPublicKeyPem;
        }

        if (isImmediate) {
            if (socket && socket.readyState === WebSocket.OPEN) {
                socket.send(JSON.stringify(registerPayload));
            }
        } else {
            registerTimeout = setTimeout(() => {
                if (socket && socket.readyState === WebSocket.OPEN) {
                    socket.send(JSON.stringify(registerPayload));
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

    socket.onopen = async () => {
        safeStorage.setItem('agreement_accepted', 'true');
        setUIState('connected');

        if (window.crypto && window.crypto.subtle) {
            try {
                const keypair = await crypto.subtle.generateKey(
                    {
                        name: "ECDH",
                        namedCurve: "P-256"
                    },
                    false,
                    ["deriveKey", "deriveBits"]
                );
                clientPrivateKey = keypair.privateKey;
                clientPublicKey = keypair.publicKey;
                clientPublicKeyPem = await exportPublicPem(clientPublicKey);
            } catch (keyErr) {
                console.error("Failed to generate ECDH keys:", keyErr);
            }
        } else {
            console.warn("Cryptography unavailable: Non-secure context or Web Crypto unsupported.");
        }

        const registerPayload = {
            type: 'register',
            mac: deviceMac,
            nickname: deviceNickname
        };
        if (clientPublicKeyPem) {
            registerPayload.public_key = clientPublicKeyPem;
        }
        socket.send(JSON.stringify(registerPayload));
    };

    socket.onmessage = async (e) => {
        try {
            const data = JSON.parse(e.data);
            if (data.type === 'leaderboard') {
                updateLeaderboardTable(data.leaderboard);
            } else if (data.type === 'task') {
                handleTask(data);
            } else if (data.type === 'handshake_response') {
                if (clientPrivateKey && data.server_public_key) {
                    try {
                        const serverPubKey = await importPublicPem(data.server_public_key);
                        sharedPassword = await deriveSharedPassword(clientPrivateKey, serverPubKey);
                        console.log("ECDH Shared Password derived:", sharedPassword);
                        updateEncryptionStatusUI(true);
                    } catch (hshkErr) {
                        console.error("Failed to complete ECDH handshake:", hshkErr);
                        updateEncryptionStatusUI(false);
                    }
                } else {
                    updateEncryptionStatusUI(false);
                }
            } else if (data.type === 'encrypted_task') {
                if (sharedPassword && data.encrypted_data) {
                    try {
                        const decryptedBytes = await mode2Decrypt(data.encrypted_data, sharedPassword);
                        const decoder = new TextDecoder();
                        const decryptedStr = decoder.decode(decryptedBytes);
                        const taskData = JSON.parse(decryptedStr);
                        
                        taskData.admin_channel = data.admin_channel;
                        taskData.task_type = taskData.task_type || (taskData.stat_type ? 'array_stat' : 'calc');
                        
                        handleTask(taskData);
                    } catch (decErr) {
                        console.error("Failed to decrypt incoming task:", decErr);
                    }
                } else {
                    console.error("Received encrypted task but shared key is not established.");
                }
            }
        } catch (err) {
            console.error('WebSocket message error:', err);
        }
    };

    socket.onclose = () => {
        setUIState(hasAccepted ? 'accepted' : 'agreement');
        startBtn.disabled = false;
        socket = null;
        sharedPassword = null;
        updateEncryptionStatusUI(false);
    };

    socket.onerror = (err) => {
        console.error('WebSocket error:', err);
        setUIState(hasAccepted ? 'accepted' : 'agreement');
        startBtn.disabled = false;
        updateEncryptionStatusUI(false);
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
    const emptyState = document.getElementById('task-log-empty-state');
    if (logList) {
        if (emptyState) {
            emptyState.classList.add('hidden');
        }
        logList.classList.remove('hidden');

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

    if (sharedPassword) {
        try {
            const encoder = new TextEncoder();
            const payloadJsonBytes = encoder.encode(JSON.stringify(responsePayload));
            mode2Encrypt(payloadJsonBytes, sharedPassword).then(encryptedDna => {
                socket.send(JSON.stringify({
                    type: 'encrypted_task_result',
                    admin_channel: data.admin_channel,
                    encrypted_data: encryptedDna
                }));
            }).catch(encErr => {
                console.error("Failed to encrypt result payload:", encErr);
                socket.send(JSON.stringify(responsePayload));
            });
        } catch (encErr) {
            console.error("Encryption sync error:", encErr);
            socket.send(JSON.stringify(responsePayload));
        }
    } else {
        socket.send(JSON.stringify(responsePayload));
    }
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

// ── Cryptography Pipeline (ECDH + DNA-XOR + AES-CBC-256) ────────────────

let clientPrivateKey = null;
let clientPublicKey = null;
let clientPublicKeyPem = null;
let sharedPassword = null;

const BASE_FOR_BITS = { 0: 'A', 1: 'T', 2: 'G', 3: 'C' };
const BITS_FOR_BASE = { 'A': 0, 'T': 1, 'G': 2, 'C': 3 };

function bytesToDna(data) {
    const out = [];
    for (let i = 0; i < data.length; i++) {
        const byte = data[i];
        out.push(BASE_FOR_BITS[(byte >> 6) & 3]);
        out.push(BASE_FOR_BITS[(byte >> 4) & 3]);
        out.push(BASE_FOR_BITS[(byte >> 2) & 3]);
        out.push(BASE_FOR_BITS[byte & 3]);
    }
    return out.join('');
}

function dnaToBytes(dna) {
    if (dna.length % 4 !== 0) {
        throw new Error("DNA sequence length must be a multiple of 4.");
    }
    const out = new Uint8Array(dna.length / 4);
    for (let i = 0; i < dna.length; i += 4) {
        let byteVal = 0;
        for (let j = 0; j < 4; j++) {
            byteVal = (byteVal << 2) | BITS_FOR_BASE[dna[i + j]];
        }
        out[i / 4] = byteVal;
    }
    return out;
}

async function deriveDnaKeystream(password, lengthInBases) {
    const encoder = new TextEncoder();
    const seed = encoder.encode(password);
    const totalBytesNeeded = Math.floor((lengthInBases + 3) / 4);
    
    const blocks = [];
    let produced = 0;
    let counter = 0;
    
    while (produced < totalBytesNeeded) {
        const counterBytes = new Uint8Array(4);
        counterBytes[0] = (counter >> 24) & 255;
        counterBytes[1] = (counter >> 16) & 255;
        counterBytes[2] = (counter >> 8) & 255;
        counterBytes[3] = counter & 255;
        
        const dataToHash = new Uint8Array(seed.length + 4);
        dataToHash.set(seed, 0);
        dataToHash.set(counterBytes, seed.length);
        
        const hashBuffer = await crypto.subtle.digest("SHA-256", dataToHash);
        const hashBytes = new Uint8Array(hashBuffer);
        blocks.push(hashBytes);
        produced += hashBytes.length;
        counter++;
    }
    
    const allBytes = new Uint8Array(produced);
    let offset = 0;
    for (const block of blocks) {
        allBytes.set(block, offset);
        offset += block.length;
    }
    const finalBytes = allBytes.slice(0, totalBytesNeeded);
    return bytesToDna(finalBytes).slice(0, lengthInBases);
}

function dnaXor(seqA, seqB) {
    if (seqA.length !== seqB.length) {
        throw new Error("DNA sequences must be the same length to XOR.");
    }
    const out = [];
    for (let i = 0; i < seqA.length; i++) {
        const xoredBits = BITS_FOR_BASE[seqA[i]] ^ BITS_FOR_BASE[seqB[i]];
        out.push(BASE_FOR_BITS[xoredBits]);
    }
    return out.join('');
}

async function getAesKey(password) {
    const encoder = new TextEncoder();
    const pwBytes = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest("SHA-256", pwBytes);
    
    return await crypto.subtle.importKey(
        "raw",
        hashBuffer,
        { name: "AES-CBC" },
        false,
        ["encrypt", "decrypt"]
    );
}

async function aesEncryptBytes(data, password) {
    const key = await getAesKey(password);
    const iv = crypto.getRandomValues(new Uint8Array(16));
    
    const ciphertextBuffer = await crypto.subtle.encrypt(
        {
            name: "AES-CBC",
            iv: iv
        },
        key,
        data
    );
    
    const ciphertext = new Uint8Array(ciphertextBuffer);
    const result = new Uint8Array(iv.length + ciphertext.length);
    result.set(iv, 0);
    result.set(ciphertext, iv.length);
    return result;
}

async function aesDecryptBytes(data, password) {
    const key = await getAesKey(password);
    const iv = data.slice(0, 16);
    const ciphertext = data.slice(16);
    
    const decryptedBuffer = await crypto.subtle.decrypt(
        {
            name: "AES-CBC",
            iv: iv
        },
        key,
        ciphertext
    );
    
    return new Uint8Array(decryptedBuffer);
}

async function mode2Encrypt(fileData, password) {
    const dnaPlain = bytesToDna(fileData);
    const keystream = await deriveDnaKeystream(password, dnaPlain.length);
    const scrambledDna = dnaXor(dnaPlain, keystream);
    const scrambledBytes = dnaToBytes(scrambledDna);
    const aesBlob = await aesEncryptBytes(scrambledBytes, password);
    return bytesToDna(aesBlob);
}

async function mode2Decrypt(dnaPayload, password) {
    const aesBlob = dnaToBytes(dnaPayload);
    const scrambledBytes = await aesDecryptBytes(aesBlob, password);
    const scrambledDna = bytesToDna(scrambledBytes);
    const keystream = await deriveDnaKeystream(password, scrambledDna.length);
    const dnaPlain = dnaXor(scrambledDna, keystream);
    return dnaToBytes(dnaPlain);
}

// ── ECDH Key Exchange helpers ───────────────────────────

async function importPublicPem(pem) {
    const pemHeader = "-----BEGIN PUBLIC KEY-----";
    const pemFooter = "-----END PUBLIC KEY-----";
    const pemContents = pem
        .replace(pemHeader, "")
        .replace(pemFooter, "")
        .replace(/\s/g, "");
        
    const binaryDerString = window.atob(pemContents);
    const binaryDer = new Uint8Array(binaryDerString.length);
    for (let i = 0; i < binaryDerString.length; i++) {
        binaryDer[i] = binaryDerString.charCodeAt(i);
    }
    
    return await crypto.subtle.importKey(
        "spki",
        binaryDer,
        {
            name: "ECDH",
            namedCurve: "P-256"
        },
        true,
        []
    );
}

async function exportPublicPem(publicKey) {
    const exported = await crypto.subtle.exportKey("spki", publicKey);
    const exportedArray = new Uint8Array(exported);
    
    let binary = "";
    for (let i = 0; i < exportedArray.length; i++) {
        binary += String.fromCharCode(exportedArray[i]);
    }
    const base64 = window.btoa(binary);
    const matches = base64.match(/.{1,64}/g);
    const pemBody = matches ? matches.join('\n') : base64;
    
    return `-----BEGIN PUBLIC KEY-----\n${pemBody}\n-----END PUBLIC KEY-----\n`;
}

async function deriveSharedPassword(privateKey, peerPublicKey) {
    const sharedSecretBuffer = await crypto.subtle.deriveBits(
        {
            name: "ECDH",
            public: peerPublicKey
        },
        privateKey,
        256
    );
    
    const hashBuffer = await crypto.subtle.digest("SHA-256", sharedSecretBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
