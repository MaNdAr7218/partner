from django.db.models.signals import post_save
from django.dispatch import receiver
from django.contrib.auth.models import User
from orders.models import Order
from .models import Notification

@receiver(post_save, sender=Order)
def order_status_notification(sender, instance, created, **kwargs):
    # Track common admin user for admin notifications
    admin_user = User.objects.filter(is_superuser=True).first()
    
    # 1. NOTIFY ADMIN on invoice submission
    if not created and instance.status == 'invoice_submitted':
        Notification.objects.create(
            user=admin_user,
            title="Invoice Submitted",
            notification_type='invoice_approval',
            body=f"Partner {instance.assigned_partner.name if instance.assigned_partner else 'unknown'} submitted an invoice for Order #{instance.order_id}. Pending approval."
        )
    
    # 2. NOTIFY CUSTOMER on partner assignment
    if not created and instance.status == 'assigned' and instance.assigned_partner:
        # Find the customer user by phone
        customer_user = User.objects.filter(username=instance.phone).first()
        if customer_user:
            Notification.objects.create(
                user=customer_user,
                title="Partner Assigned! 🚚",
                notification_type='order_status',
                body=f"Great news! {instance.assigned_partner.name} has been assigned to your order #{instance.order_id}. They will arrive on {instance.pickup_date or 'your scheduled date'}."
            )
    
    # 3. NOTIFY ADMIN on cancellation
    elif not created and instance.status == 'cancelled':
        Notification.objects.create(
            user=admin_user,
            title="Order Cancelled",
            body=f"Order #{instance.order_id} has been cancelled."
        )

