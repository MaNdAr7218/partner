from django.db import models


class ScrapCategory(models.Model):
    name = models.CharField(max_length=100, unique=True)

    def __str__(self):
        return self.name


class ScrapItem(models.Model):
    PRICE_TYPE_CHOICES = [
        ('kg', 'Per KG'),
        ('piece', 'Per Piece'),
        ('range', 'Range'),
    ]

    category = models.ForeignKey(ScrapCategory, on_delete=models.CASCADE, related_name='items')
    name = models.CharField(max_length=100)
    price_type = models.CharField(max_length=20, choices=PRICE_TYPE_CHOICES, default='kg')

    # USER PRICE (FIXED BASE)
    user_price = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    user_price_min = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    user_price_max = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    # PARTNER PRICE (EDITABLE)
    partner_price = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    partner_price_min = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    partner_price_max = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    is_active = models.BooleanField(default=True)
    last_updated = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.category.name} / {self.name}"


class PartnerScrapPrice(models.Model):
    partner = models.ForeignKey('partners.Partner', on_delete=models.CASCADE, related_name='scrap_prices')
    scrap_item = models.ForeignKey(ScrapItem, on_delete=models.CASCADE, related_name='partner_custom_prices')
    price_type = models.CharField(max_length=20, choices=ScrapItem.PRICE_TYPE_CHOICES, default='kg')
    
    price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    price_min = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    price_max = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('partner', 'scrap_item')

    def __str__(self):
        val = self.price if self.price else f"{self.price_min}-{self.price_max}"
        return f"{self.partner.name} - {self.scrap_item.name} @ ₹{val}"

from django.db.models.signals import post_save
from django.dispatch import receiver

# Delay import Partner to bottom or ensure it is loaded correctly via apps, but doing it here prevents circular runtime
# We'll use the string reference or import locally in signal
@receiver(post_save, sender='partners.Partner')
def create_partner_scrap_prices(sender, instance, created, **kwargs):
    if created:
        for item in ScrapItem.objects.filter(is_active=True):
            PartnerScrapPrice.objects.create(
                partner=instance,
                scrap_item=item,
                price_type=item.price_type,
                price=item.partner_price,
                price_min=item.partner_price_min,
                price_max=item.partner_price_max
            )

class PriceUpdateRequest(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]
    partner = models.ForeignKey('partners.Partner', on_delete=models.CASCADE, related_name='price_requests')
    scrap_item = models.ForeignKey(ScrapItem, on_delete=models.CASCADE, related_name='price_requests')
    requested_price = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.partner.name} - {self.scrap_item.name} to ₹{self.requested_price} ({self.status})"