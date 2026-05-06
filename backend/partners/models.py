from django.db import models
STATUS_CHOICES = [
    ('unverified', 'Unverified'),
    ('pending', 'Pending'),
    ('approved', 'Approved'),
]

class Partner(models.Model):
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='unverified')
    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=15, unique=True)

    is_available = models.BooleanField(default=True)

    # Profile fields
    address = models.TextField(null=True, blank=True)
    city = models.CharField(max_length=100, null=True, blank=True)
    aadhaar_number = models.CharField(max_length=20, null=True, blank=True)
    pan = models.CharField(max_length=20, null=True, blank=True)

    # Godown
    godown_address = models.TextField(null=True, blank=True)

    # Documents
    license_number = models.CharField(max_length=50, null=True, blank=True)
    vehicle_number = models.CharField(max_length=20, null=True, blank=True)

    # Document uploads
    aadhaar = models.FileField(upload_to='docs/', null=True, blank=True)
    pan_doc = models.ImageField(upload_to='partner_docs/', null=True, blank=True)
    license = models.FileField(upload_to='docs/', null=True, blank=True)
    godown_image = models.ImageField(upload_to='godown_images/', null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class PartnerVehicle(models.Model):
    partner = models.OneToOneField(Partner, on_delete=models.CASCADE, related_name='vehicle')
    vehicle_type = models.CharField(max_length=50, default='Pickup Truck')
    vehicle_number = models.CharField(max_length=20, null=True, blank=True)
    vehicle_model = models.CharField(max_length=100, null=True, blank=True)
    rc_number = models.CharField(max_length=50, null=True, blank=True)
    vehicle_image = models.ImageField(upload_to='vehicle_images/', null=True, blank=True)

    def __str__(self):
        return f"{self.partner.name} - {self.vehicle_number or 'No vehicle'}"