from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from .models import Notification

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_notifications(request):
    """
    GET /api/notifications/
    Returns notifications for the current user.
    """
    notifications = Notification.objects.filter(user=request.user).order_by('-created_at')[:50]
    data = []
    for n in notifications:
        data.append({
            "id": n.id,
            "title": n.title,
            "body": n.body,
            "notification_type": n.notification_type,
            "is_read": n.is_read,
            "created_at": n.created_at
        })
    return Response(data)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def mark_as_read(request, notification_id):
    """
    POST /api/notifications/<id>/read/
    Marks a notification as read.
    """
    try:
        notification = Notification.objects.get(id=notification_id, user=request.user)
        notification.is_read = True
        notification.save()
        return Response({"message": "Marked as read"})
    except Notification.DoesNotExist:
        return Response({"error": "Notification not found"}, status=404)
from django.contrib.auth.models import User
from partners.models import Partner
from accounts.models import Customer

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_bulk_notification(request):
    """
    POST /api/notifications/bulk/
    Body: { "recipient": "all_customers", "title": "...", "body": "...", "type": "general" }
    """
    if not request.user.is_staff:
        return Response({"error": "Admin access required"}, status=403)

    recipient_type = request.data.get('recipient')
    title = request.data.get('title')
    body = request.data.get('body')
    notif_type = request.data.get('type', 'general')

    if not title or not body:
        return Response({"error": "Title and body are required"}, status=400)

    users_to_notify = []
    
    if recipient_type == 'all_customers':
        # All users who are customers
        customer_phones = list(Customer.objects.values_list('phone', flat=True))
        users_to_notify = User.objects.filter(username__in=customer_phones)
    elif recipient_type == 'all_partners':
        # All users who are partners
        partner_phones = list(Partner.objects.values_list('phone', flat=True))
        users_to_notify = User.objects.filter(username__in=partner_phones)
    elif recipient_type == 'all_users':
        users_to_notify = User.objects.all()
    else:
        # Single user or custom filter could go here
        return Response({"error": "Invalid recipient type"}, status=400)

    notifications = []
    for u in users_to_notify:
        notifications.append(Notification(
            user=u,
            title=title,
            body=body,
            notification_type=notif_type
        ))
    
    Notification.objects.bulk_create(notifications)
    
    return Response({"message": f"Sent to {len(notifications)} users"})
