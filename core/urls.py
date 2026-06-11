from django.urls import path
from . import views

urlpatterns = [
    path('', views.client_view, name='client'),
    path('admin-dashboard/', views.admin_dashboard_view, name='admin_dashboard'),
]
