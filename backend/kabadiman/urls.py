"""
URL configuration for kabadiman project.
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [
    # Django Jazzmin Admin UI
    path('admin/', admin.site.urls),

    # ── Mobile App APIs (used by User & Partner apps) ─────────────────────────
    path('api/auth/', include('accounts.urls')),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('api/orders/', include('orders.urls')),
    path('api/partners/', include('partners.urls')),
    path('api/wallet/', include('wallet.urls')),
    path('api/locations/', include('locations.urls')),
    path('api/pricing/', include('pricing.urls')),
    path('api/notifications/', include('notifications.urls')),

    # ── Next.js Admin Panel APIs ──────────────────────────────────────────────
    # All admin panel endpoints are under /api/v1/admin/
    path('api/v1/admin/', include('admin_panel.urls')),

] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
