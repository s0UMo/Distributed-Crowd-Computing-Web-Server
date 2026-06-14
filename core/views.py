from django.shortcuts import render
from .consumers import connected_clients


def client_view(request):
    """Renders the client page with agreement and contribution controls."""
    return render(request, 'client.html')


def admin_dashboard_view(request):
    """Renders the admin dashboard with the initial list of connected devices."""
    context = {
        'initial_devices': list(connected_clients.values())
    }
    return render(request, 'admin.html', context)
