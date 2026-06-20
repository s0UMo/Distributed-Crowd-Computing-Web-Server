from django.urls import path
from . import views

urlpatterns = [
    path('', views.client_view, name='client'),
    path('admin-dashboard/', views.admin_dashboard_view, name='admin_dashboard'),
    path('blockchain/', views.blockchain_view, name='blockchain_ledger'),
    path('blockchain/rebuild/', views.rebuild_chain_view, name='rebuild_chain'),
]
