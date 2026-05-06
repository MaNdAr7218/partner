from django.urls import path
from . import views

urlpatterns = [
    path("create/", views.create_order),
    path("assigned/", views.get_assigned_orders),
    path("history/", views.get_order_history),
    path("<int:order_id>/assign/", views.assign_partner),
    path("<int:order_id>/reject/", views.reject_order),
    path("<int:order_id>/cancel/", views.cancel_order),
    path("<int:order_id>/update-location/", views.update_partner_location),
    path("<int:order_id>/tracking/", views.get_tracking),
    path("<int:order_id>/on-the-way/", views.on_the_way),
    path("<int:order_id>/arrived/", views.arrived),
    path("<int:order_id>/verify-otp/", views.verify_otp),
    path("<int:order_id>/collect/", views.start_collection),
    path("<int:order_id>/invoice/", views.submit_invoice),
    path("<int:order_id>/approve/", views.approve_invoice),
    path("<int:order_id>/confirm-payment/", views.confirm_payment),
    path("<int:order_id>/status-history/", views.get_order_status_history),
    path("<int:order_id>/", views.get_order),
    path("admin/reassign/<int:order_id>/", views.reassign_order),
    path("admin/cleanup-stuck/", views.cleanup_stuck_orders),
    path("", views.get_orders),
]

