from django.urls import path
from . import views

urlpatterns = [
    path('', views.get_notifications, name='get_notifications'),
    path('bulk/', views.send_bulk_notification, name='send_bulk_notification'),
    path('<int:notification_id>/read/', views.mark_as_read, name='mark_as_read'),

]
