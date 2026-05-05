
import os
import django
import random
from datetime import timedelta
from django.utils import timezone

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'kabadiman.settings')
django.setup()

from django.contrib.auth.models import User
from accounts.models import Customer
from partners.models import Partner
from orders.models import Order, OrderItem
from locations.models import CustomerAddress
from wallet.models import PartnerWallet, WalletTransaction

def populate():
    print("Starting dummy data population for the last 2 months...")
    
    # Get or Create Siddharth
    customer, _ = Customer.objects.get_or_create(
        phone="9876543210",
        defaults={'name': 'Siddharth (Test User)'}
    )
    
    # Get or Create Adil
    partner, _ = Partner.objects.get_or_create(
        phone="8888888888",
        defaults={'name': 'Adil (Test Partner)', 'status': 'approved'}
    )
    
    # Ensure Partner has a wallet
    wallet, _ = PartnerWallet.objects.get_or_create(partner=partner)

    # Create an address for Siddharth
    address, _ = CustomerAddress.objects.get_or_create(
        customer=customer,
        address="123, Belgaum Street, Near Market",
        defaults={'city': 'Belgaum', 'latitude': 15.8497, 'longitude': 74.4977}
    )

    statuses = ['pending', 'assigned', 'on_the_way', 'completed', 'cancelled', 'invoice_submitted']
    scrap_types = ['Paper', 'Plastic', 'Metal', 'Glass', 'Cardboard', 'Electronic']

    # Dates: Last 60 days
    now = timezone.now()
    
    order_count = 0
    for i in range(60): # 60 days
        day_date = now - timedelta(days=i)
        
        # Create 1-3 orders per day
        daily_orders = random.randint(1, 3)
        for j in range(daily_orders):
            status = random.choice(statuses)
            # Older orders are more likely to be completed
            if i > 5:
                status = random.choice(['completed', 'completed', 'cancelled', 'completed'])
            
            order = Order.objects.create(
                customer=customer,
                address=address,
                customer_name=customer.name,
                phone=customer.phone,
                status=status,
                description=f"Automated Dummy Order {order_count + 1}",
                pickup_date=day_date.date(),
                time_slot=random.choice(["10 AM - 12 PM", "2 PM - 4 PM", "5 PM - 7 PM"]),
                otp="1234",
                latitude=address.latitude,
                longitude=address.longitude
            )
            
            # Manually set the created_at to simulate history
            Order.objects.filter(order_id=order.order_id).update(created_at=day_date)
            
            if status in ['assigned', 'on_the_way', 'completed', 'invoice_submitted']:
                order.assigned_partner = partner
                order.assigned_at = day_date
            
            if status == 'completed':
                order.completed_at = day_date + timedelta(hours=random.randint(2, 24))
                order.admin_approved = True
                order.customer_amount = random.uniform(200, 2000)
                order.commission = order.customer_amount * 0.1
                order.partner_amount = order.customer_amount - order.commission
            
            order.save()
            
            # Add 1-4 items per order
            for _ in range(random.randint(1, 4)):
                weight = random.uniform(2, 40)
                price = random.uniform(5, 50)
                OrderItem.objects.create(
                    order=order,
                    scrap_type=random.choice(scrap_types),
                    weight=weight,
                    price_per_kg=price,
                    total_price=weight * price
                )
            
            order_count += 1

    # Create some historical Wallet Topups
    for i in range(10):
        day_date = now - timedelta(days=random.randint(1, 60))
        status = random.choice(['approved', 'approved', 'pending', 'rejected'])
        amount = random.choice([500, 1000, 2000, 5000])
        
        txn = WalletTransaction.objects.create(
            wallet=wallet,
            amount=amount,
            transaction_type='credit',
            payment_method=random.choice(['UPI', 'Bank Transfer']),
            status=status,
            description=f"Dummy Topup Request {i+1}"
        )
        WalletTransaction.objects.filter(id=txn.id).update(created_at=day_date)
        
        if status == 'approved':
            wallet.balance += amount
            wallet.save()

    print(f"Successfully populated {order_count} orders and 10 wallet transactions.")
    print("Admin Panel KPIs should now show trends from the last 2 months.")

if __name__ == "__main__":
    populate()
