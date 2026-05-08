from django.urls import path
from . import views

urlpatterns = [
    path('user/', views.get_user_prices, name='get_user_prices'),
    path('partner/me/', views.get_partner_prices, name='get_partner_prices'),
    path('request-update/', views.request_price_update, name='request_price_update'),
    path('requests/', views.get_price_requests, name='get_price_requests'),
    path('requests/<int:request_id>/approve/', views.approve_price_request, name='approve_price_request'),
]
