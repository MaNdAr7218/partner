from django.db import models


class Order(models.Model):

    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('assigned', 'Assigned'),
        ('on_the_way', 'On The Way'),
        ('arrived', 'Arrived'),
        ('collecting', 'Collecting'),
        ('invoice_submitted', 'Invoice Submitted'),
        ('invoice_approved', 'Invoice Approved'),
        ('completed', 'Completed'),
        ('cancelled', 'Cancelled'),
    ]

    order_id = models.AutoField(primary_key=True)

    # RELATIONS (FIXED)
    customer = models.ForeignKey(
        'accounts.Customer',
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )

    address = models.ForeignKey(
        'locations.CustomerAddress',
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )

    assigned_partner = models.ForeignKey(
        'partners.Partner',
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )

    # BASIC INFO (KEEP SAFE)
    customer_name = models.CharField(max_length=100, null=True, blank=True)
    phone = models.CharField(max_length=15, null=True, blank=True)
    scrap_types = models.JSONField(null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    image = models.ImageField(upload_to='orders/', null=True, blank=True)
    pickup_date = models.DateField(null=True, blank=True)
    time_slot = models.CharField(max_length=50, null=True, blank=True)

    # 🔥 LOCATION (ADD HERE)
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    partner_latitude = models.FloatField(null=True, blank=True)
    partner_longitude = models.FloatField(null=True, blank=True)
    # STATUS
    status = models.CharField(
        max_length=30,
        choices=STATUS_CHOICES,
        default='pending'
    )

    # OTP SYSTEM
    otp = models.CharField(max_length=4, null=True, blank=True)
    otp_verified = models.BooleanField(default=False)
    otp_created_at = models.DateTimeField(null=True, blank=True)

    # INVOICE SYSTEM
    customer_amount = models.FloatField(null=True, blank=True)
    partner_amount = models.FloatField(null=True, blank=True)
    commission = models.FloatField(null=True, blank=True)

    admin_approved = models.BooleanField(default=False)
    payment_done = models.BooleanField(default=False)

    # TIMESTAMPS (TAT TRACKING)
    assigned_at = models.DateTimeField(null=True, blank=True)
    on_the_way_at = models.DateTimeField(null=True, blank=True)
    arrived_at = models.DateTimeField(null=True, blank=True)
    collection_started_at = models.DateTimeField(null=True, blank=True)
    invoice_submitted_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    # system timestamps
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Order {self.order_id}"
    
class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE)

    scrap_type = models.CharField(max_length=100)
    weight = models.FloatField()
    price_per_kg = models.FloatField()

    total_price = models.FloatField()

    def __str__(self):
        return f"{self.scrap_type} - {self.weight}kg"
    
class OrderStatusHistory(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE)

    status = models.CharField(max_length=50)
    timestamp = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.order.order_id} - {self.status}"