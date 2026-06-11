from django.shortcuts import render
from .consumers import connected_clients

def client_view(request):
    """
    Renders the Client page where users can accept the agreement and start contributing.
    """
    return render(request, 'client.html')

def admin_dashboard_view(request):
    """
    Renders the Admin Dashboard page showing the initial list of connected clients.
    """
    context = {
        'initial_devices': list(connected_clients.values())
    }
    return render(request, 'admin.html', context)
