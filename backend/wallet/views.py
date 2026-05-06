from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from .models import PartnerWallet, WalletTransaction
from partners.models import Partner
from decimal import Decimal


# GET WALLET + TRANSACTIONS (authenticated partner, no partner_id needed)
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_wallet(request):
    try:
        partner = Partner.objects.get(phone=request.user.username)
    except Partner.DoesNotExist:
        return Response({"error": "Partner not found"}, status=404)

    wallet, created = PartnerWallet.objects.get_or_create(partner=partner)

    transactions = WalletTransaction.objects.filter(wallet=wallet).order_by('-created_at')[:50]

    tx_data = []
    for tx in transactions:
        tx_data.append({
            "id": tx.id,
            "type": tx.transaction_type,
            "amount": float(tx.amount),
            "payment_method": tx.payment_method,
            "status": tx.status,
            "description": tx.description or (
                f"{'Top-up' if tx.transaction_type == 'credit' else 'Commission deduction'}"
                f"{' for order #' + str(tx.order_id) if tx.order_id else ''}"
            ),
            "created_at": tx.created_at.isoformat() if tx.created_at else None,
        })

    return Response({
        "balance": float(wallet.balance),
        "transactions": tx_data,
    })


# TOP-UP REQUEST (pending admin approval)
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def topup_request(request):
    try:
        partner = Partner.objects.get(phone=request.user.username)
    except Partner.DoesNotExist:
        return Response({"error": "Partner not found"}, status=404)

    amount = request.data.get('amount')
    method = request.data.get('method', 'upi')
    screenshot = request.FILES.get('screenshot')

    if not amount:
        return Response({"error": "Amount is required"}, status=400)

    try:
        amount = Decimal(str(amount))
    except:
        return Response({"error": "Invalid amount"}, status=400)

    wallet, _ = PartnerWallet.objects.get_or_create(partner=partner)

    if method == 'cash':
        WalletTransaction.objects.create(
            wallet=wallet,
            amount=amount,
            transaction_type='credit',
            payment_method='cash',
            status='pending',
            description='Cash top-up request (pending admin approval)',
        )
        return Response({"message": "Cash top-up request submitted. Pending admin approval."})
    else:
        WalletTransaction.objects.create(
            wallet=wallet,
            amount=amount,
            transaction_type='credit',
            payment_method='upi',
            status='pending',
            description='UPI top-up request (pending admin approval)',
            screenshot=screenshot,
        )
        return Response({"message": "UPI top-up request submitted. Pending admin approval."})


# DEMO TOP-UP — instantly credits wallet (for MVP demo, no admin approval)
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def demo_topup(request):
    """Instantly credits dummy money to the partner wallet for demo/MVP purposes."""
    try:
        partner = Partner.objects.get(phone=request.user.username)
    except Partner.DoesNotExist:
        return Response({"error": "Partner not found"}, status=404)

    amount = request.data.get('amount', 500)
    try:
        amount = Decimal(str(amount))
        if amount <= 0 or amount > 10000:
            return Response({"error": "Demo top-up must be between ₹1 and ₹10,000"}, status=400)
    except:
        return Response({"error": "Invalid amount"}, status=400)

    wallet, _ = PartnerWallet.objects.get_or_create(partner=partner)
    wallet.balance += amount
    wallet.save()

    WalletTransaction.objects.create(
        wallet=wallet,
        amount=amount,
        transaction_type='credit',
        payment_method='demo',
        status='approved',
        description=f'Demo top-up ₹{amount} (instant)',
    )

    return Response({
        "message": f"₹{amount} added to your wallet instantly!",
        "balance": float(wallet.balance),
    })


# LEGACY: CREATE WALLET (backward compat)
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_wallet(request, partner_id):
    try:
        partner = Partner.objects.get(phone=request.user.username)
    except Partner.DoesNotExist:
        return Response({"error": "Partner not found"})

    wallet, created = PartnerWallet.objects.get_or_create(partner=partner)

    return Response({
        "message": "Wallet ready",
        "balance": float(wallet.balance)
    })


# LEGACY: GET WALLET by partner_id (backward compat)
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_wallet_by_id(request, partner_id):
    try:
        partner = Partner.objects.get(phone=request.user.username)
        wallet = PartnerWallet.objects.get(partner=partner)
    except (PartnerWallet.DoesNotExist, Partner.DoesNotExist):
        return Response({"error": "Wallet not found"})

    return Response({
        "balance": float(wallet.balance)
    })


# CREDIT MONEY
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def credit_wallet(request, partner_id):
    amount = float(request.data.get('amount'))

    try:
        partner = Partner.objects.get(phone=request.user.username)
        wallet = PartnerWallet.objects.get(partner=partner)
    except (Partner.DoesNotExist, PartnerWallet.DoesNotExist):
        return Response({"error": "Wallet not found"})

    wallet.balance += Decimal(str(amount))
    wallet.save()

    WalletTransaction.objects.create(
        wallet=wallet,
        amount=amount,
        transaction_type='credit',
        payment_method=request.data.get('method'),
        description='Manual credit',
    )

    return Response({"message": "Amount credited", "balance": float(wallet.balance)})


# DEBIT MONEY
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def debit_wallet(request, partner_id):
    amount = float(request.data.get('amount'))

    try:
        partner = Partner.objects.get(phone=request.user.username)
        wallet = PartnerWallet.objects.get(partner=partner)
    except (Partner.DoesNotExist, PartnerWallet.DoesNotExist):
        return Response({"error": "Wallet not found"})

    if wallet.balance < Decimal(str(amount)):
        return Response({"error": "Insufficient balance"})

    wallet.balance -= Decimal(str(amount))
    wallet.save()

    WalletTransaction.objects.create(
        wallet=wallet,
        amount=amount,
        transaction_type='debit',
        payment_method=request.data.get('method'),
        description='Manual debit',
    )

    return Response({"message": "Amount debited", "balance": float(wallet.balance)})
