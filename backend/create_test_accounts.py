import os
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "kabadiman.settings")
django.setup()

from django.contrib.auth.models import User
from accounts.models import Customer
from partners.models import Partner
from locations.models import CustomerAddress

def create_accounts():
    print("Creating fixed test accounts...")

    # 1. User: Siddharth (9999999999)
    user_phone = "9999999999"
    user_obj, _ = User.objects.get_or_create(username=user_phone, defaults={'first_name': 'Siddharth (Test User)'})
    customer, _ = Customer.objects.get_or_create(phone=user_phone, defaults={'name': 'Siddharth (Test User)'})
    
    # Give user a default address
    addr, created = CustomerAddress.objects.get_or_create(
        customer=customer, 
        is_default=True, 
        defaults={'address': '123, Belgaum Street, Near College', 'city': 'Belagavi', 'latitude': 15.8497, 'longitude': 74.4977}
    )
    print(f"Created User: Siddharth, Phone: {user_phone}")

    # 2. Partner: Adil (8888888888)
    partner_phone = "8888888888"
    p_user_obj, _ = User.objects.get_or_create(username=partner_phone, defaults={'first_name': 'Adil (Test Partner)'})
    partner, _ = Partner.objects.get_or_create(
        phone=partner_phone, 
        defaults={
            'name': 'Adil (Test Partner)',
            'status': 'approved',
            'is_available': True,
            'address': 'Partner HQ, Belagavi',
            'city': 'Belagavi'
        }
    )
    # Ensure partner is approved and available
    partner.status = 'approved'
    partner.is_available = True
    partner.save()
    print(f"Created Partner: Adil, Phone: {partner_phone}")
    print("Done! You can now log in using these numbers.")

if __name__ == '__main__':
    create_accounts()
