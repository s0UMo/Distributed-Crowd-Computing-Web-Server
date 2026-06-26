from django.shortcuts import render, redirect
from django.db.models import Sum
from django.views.decorators.http import require_POST
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
from .consumers import connected_clients
from .models import RewardBlock, DeviceStats


def client_view(request):
    """Renders the client page with agreement and contribution controls."""
    return render(request, 'client.html')


def admin_dashboard_view(request):
    """Renders the admin dashboard with the initial list of connected devices."""
    devices = list(connected_clients.values())
    leaderboard = sorted(devices, key=lambda x: x.get('credits', 0), reverse=True)
    context = {
        'initial_devices': devices,
        'initial_leaderboard': leaderboard
    }
    return render(request, 'admin.html', context)


def blockchain_view(request):
    """Renders the cryptographic transaction ledger page with integrity checks."""
    blocks_qs = RewardBlock.objects.order_by('id')
    
    is_secure = True
    tampered_block_id = None
    prev_calculated_hash = "0"
    
    # Run chronological validation
    blocks_list = list(blocks_qs)
    for block in blocks_list:
        generated = block.generate_hash()
        block.self_hash_valid = (block.current_hash == generated)
        block.link_valid = (block.previous_hash == prev_calculated_hash)
        block.is_secure = block.self_hash_valid and block.link_valid
        
        block.calculated_hash = generated
        block.calculated_hash_prev = prev_calculated_hash
        
        if not block.is_secure:
            is_secure = False
            if tampered_block_id is None:
                tampered_block_id = block.id
                
        prev_calculated_hash = generated
        
    # Get metric parameters
    total_blocks = len(blocks_list)
    total_rewards = sum(b.reward for b in blocks_list)
    
    # Create a MAC to Nickname map to show friendly names on the ledger
    device_nicknames = {d.mac: d.nickname for d in DeviceStats.objects.exclude(nickname='')}
    
    # Reverse the annotated list for display (newest first)
    display_blocks = list(reversed(blocks_list))
    for block in display_blocks:
        block.nickname = device_nicknames.get(block.device_mac, "")
    
    context = {
        'blocks': display_blocks,
        'is_secure': is_secure,
        'tampered_block_id': tampered_block_id,
        'total_blocks': total_blocks,
        'total_rewards': total_rewards,
        'device_nicknames': device_nicknames,
    }
    return render(request, 'blockchain.html', context)

import hashlib

@require_POST
def rebuild_chain_view(request):
    """Rebuilds the blockchain: recovers original reward values where possible,
    then recalculates all hashes sequentially."""
    blocks = list(RewardBlock.objects.order_by('id'))
    prev_hash = "0"

    for block in blocks:
        # Fix the chain link first
        block.previous_hash = prev_hash

        # Check if the self-hash matches with current data
        calculated = block.generate_hash()

        if block.current_hash == calculated:
            # Block is clean — no changes needed
            prev_hash = block.current_hash
            continue

        # Self-hash mismatch: data was tampered.
        # Try to recover the original reward by brute-forcing against
        # the stored current_hash (which was computed from original data).
        stored_hash = block.current_hash
        original_reward = block.reward  # current (possibly tampered) value
        recovered = False

        ts_str = block.timestamp.isoformat() if block.timestamp else ""
        base_data = block.server + block.device_mac
        suffix_data = ts_str + prev_hash

        for candidate in range(1, 100001):
            test_data = base_data + str(candidate) + suffix_data
            test_hash = hashlib.sha256(test_data.encode('utf-8')).hexdigest()
            if test_hash == stored_hash:
                # Found the original reward value
                block.reward = candidate
                block.current_hash = stored_hash  # preserve the original hash
                recovered = True
                break

        if not recovered:
            # Could not recover — recalculate hash from current data
            block.current_hash = calculated

        # Write the corrected block back to the database
        RewardBlock.objects.filter(id=block.id).update(
            reward=block.reward,
            previous_hash=block.previous_hash,
            current_hash=block.current_hash
        )

        prev_hash = block.current_hash

    channel_layer = get_channel_layer()
    if channel_layer:
        async_to_sync(channel_layer.group_send)(
            'blockchain_updates',
            {
                'type': 'blockchain.reload'
            }
        )

    return redirect('blockchain_ledger')
