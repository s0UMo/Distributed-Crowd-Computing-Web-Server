from django.shortcuts import render
from django.db.models import Sum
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
    
    # Cryptographic chain integrity check
    is_secure = True
    tampered_block_id = None
    prev_hash = "0"
    
    for block in blocks_qs:
        # Check current self-hash
        generated = block.generate_hash()
        if block.current_hash != generated:
            is_secure = False
            tampered_block_id = block.id
            break
        
        # Check link sequence
        if block.previous_hash != prev_hash:
            is_secure = False
            tampered_block_id = block.id
            break
        
        prev_hash = block.current_hash
        
    # Get metric parameters
    total_blocks = blocks_qs.count()
    total_rewards = blocks_qs.aggregate(total=Sum('reward'))['total'] or 0
    
    # Create a MAC to Nickname map to show friendly names on the ledger
    device_nicknames = {d.mac: d.nickname for d in DeviceStats.objects.exclude(nickname='')}
    
    # Send blocks in reverse chronological order for newest-first display
    display_blocks = list(blocks_qs.order_by('-id'))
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
