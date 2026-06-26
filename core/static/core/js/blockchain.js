(function() {
    let socket = null;
    let reconnectTimeout = null;
    let isReconnecting = false;
    const wsProtocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${location.host}/ws/blockchain/`;

    const tableTemplate = `
        <div class="table-scroll">
            <table class="ledger-table">
                <thead>
                    <tr>
                        <th class="cell-center" style="width: 70px;">Block ID</th>
                        <th>Timestamp</th>
                        <th>Recipient Node</th>
                        <th class="cell-right" style="width: 120px;">Reward Issued</th>
                        <th>Previous Hash</th>
                        <th>Current Hash</th>
                    </tr>
                </thead>
                <tbody>
                </tbody>
            </table>
        </div>
    `;

    const emptyStateHTML = `
        <div class="empty-state-box">
            <svg class="empty-state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" xmlns="http://www.w3.org/2000/svg">
                <title>blockchain-07</title>
                <g fill="none" stroke="currentColor" stroke-width="1.5">
                    <path stroke-linejoin="round" d="M5.5 10.5c.122 0 .236-.056.463-.17l1.825-.908C8.596 9.019 9 8.818 9 8.5v-4m-3.5 6c-.122 0-.236-.056-.463-.17l-1.825-.908C2.404 9.019 2 8.818 2 8.5v-4m3.5 6v-4M2 4.5c0 .318.404.52 1.212.922l1.825.908c.227.113.34.17.463.17c.122 0 .236-.057.463-.17l1.825-.908C8.596 5.019 9 4.818 9 4.5s-.404-.52-1.212-.922L5.963 2.67c-.227-.113-.34-.17-.463-.17c-.122 0-.236.057-.463.17l-1.825.908C2.404 3.981 2 4.182 2 4.5Zm16.5 6c.122 0 .236-.056.463-.17l1.825-.908C21.596 9.019 22 8.818 22 8.5v-4m-3.5 6c-.122 0-.236-.056-.463-.17l-1.825-.908C15.404 9.019 15 8.818 15 8.5v-4m3.5 6v-4m-3.5-2c0 .318.404.52 1.212.922l1.825.908c.227.113.34.17.463.17c.122 0 .236-.057.463-.17l1.825-.908C21.596 5.019 22 4.5s-.404-.52-1.212-.922l-1.825-.908c-.227-.113-.34-.17-.463-.17c-.122 0-.236.057-.463.17l-1.825.908C15.404 3.981 15 4.182 15 4.5Z"/>
                    <path stroke-linecap="round" d="M11.5 6.5h1M2 12.5V16c0 1.404 0 2.107.337 2.611a2 2 0 0 0 .552.552c.504.337 1.206.337 2.61.337M22 12.5V16c0 1.404 0 2.107-.337 2.611a2 2 0 0 1-.552.552c-.504.337-1.207.337-2.611.337m-4.75-2.569c.723.01 1.133.063 1.408.332c.342.335.342.874.342 1.951c0 1.078 0 1.617-.342 1.951c-.341.335-.891.335-1.991.335h-2.334c-1.1 0-1.65 0-1.991-.335c-.342-.334-.342-.873-.342-1.95c0-1.078 0-1.617.342-1.952c.275-.27.685-.322 1.408-.332q.262-.003.583-.002h2.334q.32 0 .583.002Zm-3.5 0v-1.717c0-.947.783-1.714 1.75-1.714c.966 0 1.75.768 1.75 1.714v1.717"/>
                </g>
            </svg>
            <div class="empty-state-title">No transactions recorded</div>
            <div class="empty-state-subtitle">Complete computations to start generating block reward logs.</div>
        </div>
    `;

    function connect() {
        console.log("Connecting to blockchain WebSocket...");
        socket = new WebSocket(wsUrl);

        socket.onopen = function() {
            console.log("Connected to blockchain WebSocket.");
            isReconnecting = false;
            if (reconnectTimeout) {
                clearTimeout(reconnectTimeout);
                reconnectTimeout = null;
            }
        };

        socket.onmessage = function(e) {
            try {
                const event = JSON.parse(e.data);
                if (event.type === 'blockchain_update') {
                    handleBlockchainUpdate(event.data);
                } else if (event.type === 'blockchain_clear') {
                    handleBlockchainClear();
                } else if (event.type === 'blockchain_reload') {
                    console.log("Rebuild detected, reloading page...");
                    location.reload();
                }
            } catch (err) {
                console.error("Error processing websocket message:", err);
            }
        };

        socket.onclose = function() {
            console.warn("Blockchain WebSocket disconnected.");
            triggerReconnect();
        };

        socket.onerror = function(err) {
            console.error("Blockchain WebSocket error:", err);
            socket.close();
        };
    }

    function triggerReconnect() {
        if (isReconnecting) return;
        isReconnecting = true;
        reconnectTimeout = setTimeout(function() {
            connect();
        }, 3000);
    }

    function handleBlockchainUpdate(data) {
        // Update metric cards
        const totalBlocksEl = document.getElementById('total-blocks');
        const rewardedCreditsEl = document.getElementById('rewarded-credits');
        if (totalBlocksEl) totalBlocksEl.innerText = data.total_blocks;
        if (rewardedCreditsEl) rewardedCreditsEl.innerText = '+' + data.total_rewards;

        // Update Chain Integrity card
        const successEl = document.getElementById('integrity-status-success');
        const errorEl = document.getElementById('integrity-status-error');
        const rebuildForm = document.getElementById('rebuild-form');
        const tamperedText = document.getElementById('tampered-block-text');

        if (data.is_secure) {
            if (successEl) successEl.style.display = 'inline-flex';
            if (errorEl) errorEl.style.display = 'none';
            if (rebuildForm) rebuildForm.style.display = 'none';
        } else {
            if (successEl) successEl.style.display = 'none';
            if (errorEl) errorEl.style.display = 'inline-flex';
            if (rebuildForm) rebuildForm.style.display = 'block';
            if (tamperedText) tamperedText.innerText = `(Block #${data.tampered_block_id})`;
        }

        // Add new block to table
        if (data.latest_block) {
            const ledgerCard = document.getElementById('ledger-card');
            if (!ledgerCard) return;

            // Check if empty state exists and needs removal
            const emptyBox = ledgerCard.querySelector('.empty-state-box');
            if (emptyBox) {
                emptyBox.remove();
                ledgerCard.insertAdjacentHTML('beforeend', tableTemplate);
            }

            const tbody = ledgerCard.querySelector('.ledger-table tbody');
            if (tbody) {
                const rowHTML = generateBlockRowHTML(data.latest_block);
                tbody.insertAdjacentHTML('afterbegin', rowHTML);
            }
        }
    }

    function handleBlockchainClear() {
        // Reset metrics
        const totalBlocksEl = document.getElementById('total-blocks');
        const rewardedCreditsEl = document.getElementById('rewarded-credits');
        if (totalBlocksEl) totalBlocksEl.innerText = '0';
        if (rewardedCreditsEl) rewardedCreditsEl.innerText = '+0';

        // Reset Chain Integrity card to SECURE
        const successEl = document.getElementById('integrity-status-success');
        const errorEl = document.getElementById('integrity-status-error');
        const rebuildForm = document.getElementById('rebuild-form');
        if (successEl) successEl.style.display = 'inline-flex';
        if (errorEl) errorEl.style.display = 'none';
        if (rebuildForm) rebuildForm.style.display = 'none';

        // Restore empty state
        const ledgerCard = document.getElementById('ledger-card');
        if (ledgerCard) {
            const tableScroll = ledgerCard.querySelector('.table-scroll');
            if (tableScroll) tableScroll.remove();
            
            const emptyBox = ledgerCard.querySelector('.empty-state-box');
            if (!emptyBox) {
                ledgerCard.insertAdjacentHTML('beforeend', emptyStateHTML);
            }
        }
    }

    function generateBlockRowHTML(block) {
        const isRowSecure = block.is_secure;
        const rowClass = isRowSecure ? '' : 'row-breached';
        
        let recipientHTML = '';
        if (block.nickname) {
            recipientHTML = `<span class="node-recipient" title="MAC: ${block.device_mac}" onclick="alert('Device Nickname: ${block.nickname}\\nMAC Address: ${block.device_mac}')">${block.nickname}</span>`;
        } else {
            recipientHTML = `<span class="node-recipient" title="MAC: ${block.device_mac}" onclick="alert('Device MAC Address: ${block.device_mac}')">${block.device_mac}</span>`;
        }
        
        const rewardHTML = !block.self_hash_valid 
            ? `<span class="reward-tampered">+${block.reward}</span>`
            : `+${block.reward}`;
            
        let prevHashHTML = '';
        if (!block.link_valid) {
            prevHashHTML = `
                <div class="hash-invalid" title="Chain link broken! Previous block data was tampered." onclick="alert('Previous Hash (Stored in DB): ${block.previous_hash}\\nExpected Hash (Calculated from previous block): ${block.calculated_hash_prev}')">
                    <span class="hash-stored-mismatch" style="color: #777;">${block.previous_hash.slice(0, 10)}...</span>
                    <span class="hash-expected-calc">Expected: ${block.calculated_hash_prev.slice(0, 10)}...</span>
                </div>
            `;
        } else {
            prevHashHTML = `
                <span class="hash-value cell-mono" title="${block.previous_hash}" onclick="alert('Previous Block Hash:\\n${block.previous_hash}')">
                    ${block.previous_hash.slice(0, 10)}...
                </span>
            `;
        }
        
        let currentHashHTML = '';
        if (!block.self_hash_valid) {
            currentHashHTML = `
                <div class="hash-invalid" title="Self-hash mismatch! Block data was tampered." onclick="alert('Stored Hash (in DB): ${block.current_hash}\\nCalculated Hash (from block fields): ${block.calculated_hash}')">
                    <span class="hash-stored-mismatch" style="text-decoration: line-through; color: #777;">${block.current_hash.slice(0, 10)}...</span>
                    <span class="hash-expected-calc">Calculated: ${block.calculated_hash.slice(0, 10)}...</span>
                </div>
            `;
        } else {
            currentHashHTML = `
                <span class="hash-value cell-mono" title="${block.current_hash}" onclick="alert('Current Block Hash:\\n${block.current_hash}')">
                    ${block.current_hash.slice(0, 10)}...
                </span>
            `;
        }
        
        return `
            <tr class="${rowClass}">
                <td class="cell-center cell-bold">
                    <span>#${block.id}</span>
                </td>
                <td class="cell-mono" style="font-size: 12px; color: #666;">${block.timestamp}</td>
                <td>${recipientHTML}</td>
                <td class="cell-right cell-mono cell-bold credit-positive">${rewardHTML}</td>
                <td>${prevHashHTML}</td>
                <td>${currentHashHTML}</td>
            </tr>
        `;
    }

    // Start WebSocket connection
    connect();
})();
