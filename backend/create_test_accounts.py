
import os
import django
from django.contrib.auth.models import User
from accounts.models import Customer
from partners.models import Partner
from wallet.models import PartnerWallet

def create_accounts():
    # 1. Create User Account (Siddharth)
    user_phone = "9876543210"
    user_name = "Siddharth"
    user_pass = "pass123"
    
    # Create Django User
    u, created = User.objects.get_or_create(username=user_phone)
    u.set_password(user_pass)
    u.save()
    
    # Create Customer Profile
    c, created = Customer.objects.get_or_create(phone=user_phone, defaults={'name': user_name})
    if not created:
        c.name = user_name
        c.save()
    
    print(f"User Created: {user_name} | Phone: {user_phone} | Pass: {user_pass}")
    
    # 2. Create Partner Account (Adil)
    partner_phone = "8888888888"
    partner_name = "Adil"
    partner_pass = "adil123"
    
    # Create Django User
    pu, created = User.objects.get_or_create(username=partner_phone)
    pu.set_password(partner_pass)
    pu.save()
    
    # Create Partner Profile
    p, created = Partner.objects.get_or_create(phone=partner_phone, defaults={'name': partner_name, 'status': 'approved'})
    if not created:
        p.name = partner_name
        p.status = 'approved'
        p.save()
        
    # Ensure Wallet exists
    PartnerWallet.objects.get_or_create(partner=p, defaults={'balance': 500.0}) # Give some initial balance for testing
    
    print(f"Partner Created: {partner_name} | Phone: {partner_phone} | Pass: {partner_pass}")

if __name__ == "__main__":
    create_accounts()
