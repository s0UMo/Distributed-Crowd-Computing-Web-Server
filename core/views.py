from django.shortcuts import render
from .consumers import connected_clients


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
