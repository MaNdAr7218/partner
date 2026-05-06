from django.urls import path
from . import views

urlpatterns = [
    # New parameterless endpoints (partner identified by JWT)
    path('', views.get_wallet, name='get_wallet'),
    path('topup-request/', views.topup_request, name='topup_request'),
    path('demo-topup/', views.demo_topup, name='demo_topup'),
    # Legacy partner_id-based routes (backward compat)
    path('<int:partner_id>/create/', views.create_wallet),
    path('<int:partner_id>/', views.get_wallet_by_id),
    path('<int:partner_id>/credit/', views.credit_wallet),
    path('<int:partner_id>/debit/', views.debit_wallet),
]