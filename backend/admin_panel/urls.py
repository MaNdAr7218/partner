from django.urls import path
from pricing.views import get_price_requests, approve_price_request
from .views import (
    dashboard,
    admin_login,
    dashboard_stats,
    admin_orders,
    admin_assign_partner,
    admin_approve_invoice,
    admin_reassign_order,
    admin_cancel_order,
    admin_partners,
    admin_approve_partner,
    admin_reject_partner,
    admin_toggle_partner,
    admin_pricing,
    admin_update_pricing,
    admin_customers,
    admin_notifications,
    admin_wallet_topups,
    admin_update_wallet_topup_status,
)

urlpatterns = [
    # Legacy Django template dashboard
    path('', dashboard, name='admin-panel-dashboard'),

    # ── Auth ─────────────────────────────────────────────────────────────────
    path('login/', admin_login, name='admin-login'),

    # ── KPI / Dashboard Stats ────────────────────────────────────────────────
    path('dashboard-stats/', dashboard_stats, name='dashboard-stats'),

    # ── Orders ───────────────────────────────────────────────────────────────
    path('orders/', admin_orders, name='admin-orders'),
    path('orders/<int:order_id>/assign/', admin_assign_partner, name='admin-assign-partner'),
    path('orders/<int:order_id>/approve-invoice/', admin_approve_invoice, name='admin-approve-invoice'),
    path('orders/<int:order_id>/reassign/', admin_reassign_order, name='admin-reassign-order'),
    path('orders/<int:order_id>/cancel/', admin_cancel_order, name='admin-cancel-order'),

    # ── Partners ─────────────────────────────────────────────────────────────
    path('partners/', admin_partners, name='admin-partners'),
    path('partners/<int:partner_id>/approve/', admin_approve_partner, name='admin-approve-partner'),
    path('partners/<int:partner_id>/reject/', admin_reject_partner, name='admin-reject-partner'),
    path('partners/<int:partner_id>/toggle/', admin_toggle_partner, name='admin-toggle-partner'),

    # ── Pricing ──────────────────────────────────────────────────────────────
    path('pricing/', admin_pricing, name='admin-pricing'),
    path('pricing/<int:item_id>/', admin_update_pricing, name='admin-update-pricing'),
    path('pricing/requests/', get_price_requests, name='admin-price-requests'),
    path('pricing/requests/<int:request_id>/approve/', approve_price_request, name='admin-approve-price-request'),

    # ── Customers ────────────────────────────────────────────────────────────
    path('customers/', admin_customers, name='admin-customers'),

    # ── Notifications ────────────────────────────────────────────────────────
    path('notifications/', admin_notifications, name='admin-notifications'),
    path('notifications/broadcast/', admin_notifications, name='admin-notifications-broadcast'),


    # ── Wallet ───────────────────────────────────────────────────────────────
    path('wallet/topups/', admin_wallet_topups, name='admin-wallet-topups'),
    path('wallet/topups/<int:topup_id>/', admin_update_wallet_topup_status, name='admin-update-wallet-topup-status'),
]