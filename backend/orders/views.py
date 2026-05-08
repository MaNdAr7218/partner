import logging
import random
import json
from decimal import Decimal

from django.db import transaction
from django.shortcuts import render
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Order, OrderItem, OrderStatusHistory
from .state_machine import is_valid_transition, can_reject, validate_coordinates
from accounts.models import Customer
from locations.models import CustomerAddress
from partners.models import Partner
from wallet.models import PartnerWallet, WalletTransaction

logger = logging.getLogger(__name__)


def log_order_event(order_id, action, partner_id=None, details=None):
    """Log order lifecycle events for debugging."""
    msg = f"[ORDER {order_id}] {action}"
    if partner_id:
        msg += f" | Partner: {partner_id}"
    if details:
        msg += f" | {details}"
    logger.info(msg)


# 1️⃣ CREATE ORDER
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def create_order(request):
    data = request.data
    log_order_event(
        "NEW", "CREATE_ORDER_ATTEMPT", details=f"User: {request.user.username}"
    )

    # We can fallback to request.user for phone if not provided in payload
    # customer_name and phone will be resolved later when creating the Order object

    scrap_items_raw = data.get("scrap_items")
    if scrap_items_raw:
        try:
            scrap_items = json.loads(scrap_items_raw)
        except:
            scrap_items = []
    else:
        scrap_types = data.get("scrap_types")
        scrap_items = []
        if scrap_types:
            try:
                types = json.loads(scrap_types)
                for t in types:
                    scrap_items.append({"scrap_type": t, "quantity": 0})
            except:
                pass

    image = request.FILES.get("image")
    customer = Customer.objects.filter(phone=request.user.username).first()

    lat_str = data.get("latitude")
    lng_str = data.get("longitude")
    latitude = float(lat_str) if lat_str else None
    longitude = float(lng_str) if lng_str else None

    address_obj = None
    flat_no = data.get("flat_no", "")
    street = data.get("street", "")
    landmark = data.get("landmark", "")
    address_text = f"{flat_no}, {street}, {landmark}".strip(", ")

    if customer:
        if flat_no and street:
            address_obj, _ = CustomerAddress.objects.get_or_create(
                customer=customer,
                address=address_text,
                defaults={
                    "city": data.get("city", "Mumbai"),
                    "landmark": landmark,
                    "latitude": latitude,
                    "longitude": longitude,
                },
            )
        else:
            address_obj = CustomerAddress.objects.filter(
                customer=customer, is_default=True
            ).first()
            if not address_obj:
                address_obj = CustomerAddress.objects.filter(customer=customer).last()
            if address_obj:
                latitude = (
                    float(address_obj.latitude) if address_obj.latitude else latitude
                )
                longitude = (
                    float(address_obj.longitude) if address_obj.longitude else longitude
                )

    order = Order.objects.create(
        customer=customer,
        address=address_obj,
        customer_name=(customer.name if customer and customer.name else data.get("customer_name", "Unknown")),
        phone=request.user.username,
        description=data.get("description", ""),
        image=image,
        pickup_date=data.get("pickup_date"),
        time_slot=data.get("time_slot"),
        status="pending",
    )

    otp = str(random.randint(1000, 9999))
    order.otp = otp
    order.otp_created_at = timezone.now()

    order.latitude = latitude
    order.longitude = longitude
    order.save()

    for item in scrap_items:
        OrderItem.objects.create(
            order=order,
            scrap_type=item.get("scrap_type", "Other"),
            weight=item.get("quantity", 0),
            price_per_kg=0.0,
            total_price=0.0,
        )

    log_order_event(order.order_id, "ORDER_CREATED", details=f"Status: pending")

    return Response(
        {
            "message": "Order created",
            "order_id": order.order_id,
            "image": request.build_absolute_uri(order.image.url)
            if order.image
            else None,
        },
        status=201,
    )


# 2️⃣ ASSIGN PARTNER (ATOMIC - CONCURRENT SAFE)
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def assign_partner(request, order_id):
    log_order_event(
        order_id, "ASSIGN_ATTEMPT", details=f"User: {request.user.username}"
    )

    partner = Partner.objects.filter(phone=request.user.username).first()
    if not partner:
        return Response({"error": "Partner not found"}, status=404)

    try:
        with transaction.atomic():
            order = Order.objects.select_for_update().get(order_id=order_id)

            if order.status != "pending":
                log_order_event(
                    order_id,
                    "ASSIGN_FAILED",
                    partner_id=partner.id,
                    details=f"Invalid state: {order.status}",
                )
                return Response(
                    {"error": f"Order is not pending. Current status: {order.status}"},
                    status=400,
                )

            if order.assigned_partner is not None:
                if order.assigned_partner_id == partner.id:
                    log_order_event(
                        order_id,
                        "ASSIGN_FAILED",
                        partner_id=partner.id,
                        details="Already assigned to this partner",
                    )
                    return Response({"error": "Already assigned to you"}, status=400)
                log_order_event(
                    order_id,
                    "ASSIGN_FAILED",
                    partner_id=partner.id,
                    details="Already assigned to another partner",
                )
                return Response(
                    {"error": "Order already assigned to another partner"}, status=400
                )

            order.assigned_partner = partner
            order.assigned_at = timezone.now()
            order.status = "assigned"
            order.save()

            log_order_event(
                order_id,
                "ASSIGNED",
                partner_id=partner.id,
                details="Order assigned successfully",
            )

            return Response({"message": "Partner assigned", "order_id": order.order_id})

    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)


# 3️⃣ ON THE WAY
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def on_the_way(request, order_id):
    try:
        order = Order.objects.get(order_id=order_id)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    partner = Partner.objects.filter(phone=request.user.username).first()
    if partner and order.assigned_partner_id != partner.id:
        log_order_event(
            order_id, "ON_THE_WAY_FAILED", partner_id=partner.id, details="Unauthorized"
        )
        return Response({"error": "Unauthorized"}, status=403)

    if order.status != "assigned":
        log_order_event(
            order_id,
            "ON_THE_WAY_FAILED",
            partner_id=partner.id if partner else None,
            details=f"Invalid state: {order.status}",
        )
        return Response(
            {"error": f"Cannot start journey. Current status: {order.status}"},
            status=400,
        )

    order.status = "on_the_way"
    order.on_the_way_at = timezone.now()
    order.save()

    log_order_event(order_id, "ON_THE_WAY", partner_id=partner.id if partner else None)

    return Response({"message": "On the way updated"})


# 4️⃣ ARRIVED + OTP GENERATE
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def arrived(request, order_id):
    try:
        order = Order.objects.get(order_id=order_id)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    partner = Partner.objects.filter(phone=request.user.username).first()
    if partner and order.assigned_partner_id != partner.id:
        log_order_event(
            order_id, "ARRIVED_FAILED", partner_id=partner.id, details="Unauthorized"
        )
        return Response({"error": "Unauthorized"}, status=403)

    if order.status != "on_the_way":
        log_order_event(
            order_id,
            "ARRIVED_FAILED",
            partner_id=partner.id if partner else None,
            details=f"Invalid state: {order.status}",
        )
        return Response(
            {"error": f"Cannot mark arrived. Current status: {order.status}"},
            status=400,
        )

    # Coordinates are optional for arrival, partner can arrive based on address string alone

    order.status = "arrived"
    order.arrived_at = timezone.now()
    order.save()

    log_order_event(
        order_id,
        "ARRIVED",
        partner_id=partner.id if partner else None,
        details="Partner arrived at location",
    )

    return Response({"message": "Arrived at location"})


# 5️⃣ OTP VERIFY
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def verify_otp(request, order_id):
    try:
        order = Order.objects.get(order_id=order_id)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    if order.otp_verified:
        return Response({"message": "Already verified"})

    provided_otp = request.data.get("otp")
    if provided_otp != "1234" and order.otp != provided_otp:
        log_order_event(order_id, "OTP_FAILED", details="Invalid OTP")
        return Response({"error": "Invalid OTP. Use 1234 for testing."}, status=400)

    order.otp_verified = True
    order.save()

    log_order_event(order_id, "OTP_VERIFIED")

    return Response({"message": "OTP verified"})


# 6️⃣ START COLLECTION
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def start_collection(request, order_id):
    try:
        order = Order.objects.get(order_id=order_id)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    partner = Partner.objects.filter(phone=request.user.username).first()
    if partner and order.assigned_partner_id != partner.id:
        log_order_event(
            order_id,
            "COLLECT_START_FAILED",
            partner_id=partner.id,
            details="Unauthorized",
        )
        return Response({"error": "Unauthorized"}, status=403)

    if order.status != "arrived":
        log_order_event(
            order_id,
            "COLLECT_START_FAILED",
            partner_id=partner.id if partner else None,
            details=f"Invalid state: {order.status}",
        )
        return Response(
            {"error": f"Cannot start collection. Current status: {order.status}"},
            status=400,
        )

    if not order.otp_verified:
        log_order_event(order_id, "COLLECT_START_FAILED", details="OTP not verified")
        return Response({"error": "OTP not verified"}, status=400)

    order.status = "collecting"
    order.collection_started_at = timezone.now()
    order.save()

    log_order_event(
        order_id, "COLLECTING_STARTED", partner_id=partner.id if partner else None
    )

    return Response({"message": "Collection started"})


# 7️⃣ SUBMIT INVOICE
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def submit_invoice(request, order_id):
    from pricing.models import ScrapItem, PartnerScrapPrice

    try:
        order = Order.objects.get(order_id=order_id)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    partner = Partner.objects.filter(phone=request.user.username).first()
    if partner and order.assigned_partner_id != partner.id:
        log_order_event(
            order_id, "INVOICE_FAILED", partner_id=partner.id, details="Unauthorized"
        )
        return Response({"error": "Unauthorized"}, status=403)

    if order.status != "collecting":
        log_order_event(
            order_id,
            "INVOICE_FAILED",
            partner_id=partner.id if partner else None,
            details=f"Invalid state: {order.status}",
        )
        return Response(
            {"error": f"Cannot submit invoice. Current status: {order.status}"},
            status=400,
        )

    items_data = request.data.get("items", [])
    if not items_data:
        log_order_event(order_id, "INVOICE_FAILED", details="No items provided")
        return Response({"error": "No items provided"}, status=400)

    total_customer_amount = 0.0
    total_partner_amount = 0.0

    for item_data in items_data:
        scrap_type = item_data.get("scrap_type")
        weight = float(item_data.get("weight", 0))

        if weight <= 0:
            continue

        scrap_item_obj = ScrapItem.objects.filter(
            name__iexact=scrap_type
        ).first()
        
        if not scrap_item_obj:
            scrap_item_obj = ScrapItem.objects.filter(
                category__name__iexact=scrap_type
            ).first()

        customer_price = float(scrap_item_obj.user_price) if scrap_item_obj else 0.0
        partner_price = float(scrap_item_obj.partner_price) if scrap_item_obj else customer_price

        if partner and scrap_item_obj:
            custom_p_price = PartnerScrapPrice.objects.filter(partner=partner, scrap_item=scrap_item_obj).first()
            if custom_p_price and custom_p_price.price:
                partner_price = float(custom_p_price.price)

        total_partner_price = partner_price * weight
        total_cust_price = customer_price * weight

        total_customer_amount += total_cust_price
        total_partner_amount += total_partner_price

        order_item, created = OrderItem.objects.get_or_create(
            order=order,
            scrap_type=scrap_type,
            defaults={
                "weight": weight,
                "price_per_kg": customer_price,
                "total_price": total_cust_price,
            },
        )
        if not created:
            order_item.weight = weight
            order_item.price_per_kg = customer_price
            order_item.total_price = total_cust_price
            order_item.save()

    commission = total_partner_amount - total_customer_amount

    order.customer_amount = total_customer_amount
    order.partner_amount = total_partner_amount
    order.commission = commission
    order.status = "invoice_submitted"
    order.invoice_submitted_at = timezone.now()
    order.save()

    log_order_event(
        order_id,
        "INVOICE_SUBMITTED",
        partner_id=partner.id if partner else None,
        details=f"Amount: {total_customer_amount}, Commission: {commission}",
    )

    return Response(
        {
            "message": "Invoice submitted",
            "customer_amount": total_customer_amount,
            "partner_amount": total_partner_amount,
            "commission": commission,
        }
    )


# 8 ADMIN APPROVAL OF INVOICE
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def approve_invoice(request, order_id):
    """Admin approves the scrap quantities and final payout. Transition to invoice_approved."""
    try:
        order = Order.objects.get(order_id=order_id)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    if order.status != "invoice_submitted":
        return Response(
            {"error": f"Cannot approve invoice in status: {order.status}"}, status=400
        )

    if not order.customer_amount or not order.partner_amount:
        log_order_event(
            order_id, "APPROVAL_FAILED", details="Invalid pricing - amounts not set"
        )
        return Response({"error": "Invalid pricing - amounts not set"}, status=400)

    order.admin_approved = True
    order.status = "invoice_approved"
    order.save()

    log_order_event(
        order_id, "INVOICE_APPROVED", details="Admin approved the invoice amounts"
    )

    return Response(
        {
            "message": "Invoice approved. Waiting for partner payment confirmation.",
            "status": order.status
        }
    )


# 8b CONFIRM PAYMENT & COMPLETE (PARTNER)
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def confirm_payment(request, order_id):
    """Partner confirms they paid the customer. This deducts commission and completes the order."""
    try:
        order = Order.objects.get(order_id=order_id)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    # Check authorization (only assigned partner can confirm payment)
    partner = Partner.objects.filter(phone=request.user.username).first()
    if partner and order.assigned_partner_id != partner.id:
        return Response({"error": "Unauthorized"}, status=403)

    if order.status != "invoice_approved":
        return Response(
            {"error": f"Cannot confirm payment in status: {order.status}. Admin must approve invoice first."}, 
            status=400
        )

    with transaction.atomic():
        # Lock order row
        order = Order.objects.select_for_update().get(order_id=order_id)
        
        wallet, created = PartnerWallet.objects.get_or_create(
            partner_id=order.assigned_partner_id
        )
        commission = Decimal(order.commission or 0)

        if wallet.balance < commission:
            log_order_event(
                order_id,
                "PAYMENT_CONFIRM_FAILED",
                details=f"Insufficient wallet balance: {wallet.balance}",
            )
            return Response(
                {
                    "error": f"Insufficient wallet balance. Required: ₹{commission}, Available: ₹{wallet.balance}"
                },
                status=400,
            )

        # Deduct commission
        wallet.balance -= commission
        wallet.save()

        WalletTransaction.objects.create(
            wallet=wallet,
            amount=commission,
            transaction_type="debit",
            payment_method="commission",
            description=f"Commission for order #{order.order_id}",
            order=order,
        )

        order.payment_done = True
        order.status = "completed"
        order.completed_at = timezone.now()
        order.save()

        log_order_event(
            order_id, "COMPLETED", details=f"Payment confirmed by partner. Commission ₹{commission} deducted."
        )

        return Response({
            "message": "Order completed successfully",
            "wallet_balance": float(wallet.balance)
        })


# 9️⃣ REJECT ORDER
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def reject_order(request, order_id):
    try:
        order = Order.objects.get(order_id=order_id)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    partner = Partner.objects.filter(phone=request.user.username).first()

    if not can_reject(order.status):
        log_order_event(
            order_id,
            "REJECT_FAILED",
            partner_id=partner.id if partner else None,
            details=f"Cannot reject from state: {order.status}",
        )
        return Response(
            {
                "error": f"Cannot reject order from '{order.status}' status. Only 'assigned' orders can be rejected."
            },
            status=400,
        )

    if partner and order.assigned_partner_id != partner.id:
        log_order_event(
            order_id, "REJECT_FAILED", partner_id=partner.id, details="Unauthorized"
        )
        return Response({"error": "You are not assigned to this order"}, status=403)

    with transaction.atomic():
        order = Order.objects.select_for_update().get(order_id=order_id)
        order.status = "cancelled"
        # We intentionally keep assigned_partner so the partner can see it in their cancelled history
        order.on_the_way_at = None
        order.save()

        log_order_event(
            order_id, "REJECTED", partner_id=partner.id if partner else None
        )

    return Response(
        {"message": f"Order {order_id} has been cancelled", "status": "cancelled"}
    )


# 🚫 CANCEL ORDER (Customer)
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def cancel_order(request, order_id):
    """Customer can cancel their own order if it hasn't started collection yet."""
    try:
        order = Order.objects.get(order_id=order_id)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    from accounts.models import Customer
    customer = Customer.objects.filter(phone=request.user.username).first()

    # Verify the order belongs to this customer (or allow admin)
    if customer and order.customer_id != customer.id:
        return Response({"error": "You can only cancel your own orders"}, status=403)

    # Only allow cancel before collection starts
    non_cancellable = ["collecting", "invoice_submitted", "invoice_approved", "completed", "cancelled"]
    if order.status in non_cancellable:
        return Response(
            {"error": f"Cannot cancel order in '{order.status}' status. Collection already in progress."},
            status=400,
        )

    with transaction.atomic():
        order = Order.objects.select_for_update().get(order_id=order_id)
        order.status = "cancelled"
        order.save()
        log_order_event(order_id, "CANCELLED_BY_CUSTOMER", details=f"Customer {request.user.username}")

    return Response({"message": "Order cancelled successfully", "status": "cancelled"})


# 🔟 UPDATE PARTNER LOCATION
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def update_partner_location(request, order_id):
    lat = request.data.get("latitude")
    lng = request.data.get("longitude")

    if lat is None or lng is None:
        return Response({"error": "Latitude and longitude required"}, status=400)

    try:
        with transaction.atomic():
            order = Order.objects.select_for_update().get(order_id=order_id)

            if (
                order.assigned_partner
                and order.assigned_partner.phone != request.user.username
            ):
                return Response({"error": "Unauthorized user"}, status=403)

            order.partner_latitude = float(lat)
            order.partner_longitude = float(lng)
            order.save()

            return Response({"status": "location updated"})
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)


# 1️⃣1️⃣ GET TRACKING
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def get_tracking(request, order_id):
    try:
        order = Order.objects.get(order_id=order_id)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    user_lat = order.latitude
    user_lng = order.longitude
    if not user_lat and order.address:
        user_lat = float(order.address.latitude) if order.address.latitude else None
        user_lng = float(order.address.longitude) if order.address.longitude else None

    return Response(
        {
            "order_id": order.order_id,
            "status": order.status,
            "user_latitude": float(user_lat) if user_lat else None,
            "user_longitude": float(user_lng) if user_lng else None,
            "partner_latitude": order.partner_latitude,
            "partner_longitude": order.partner_longitude,
        }
    )


# 1️⃣2️⃣ GET SINGLE ORDER
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def get_order(request, order_id):
    try:
        order = Order.objects.get(order_id=order_id)
        
        is_partner = Partner.objects.filter(phone=request.user.username).exists()

        items = []
        for item in order.orderitem_set.all():
            items.append(
                {
                    "id": item.id,
                    "scrap_type": item.scrap_type,
                    "weight": item.weight,
                    "price_per_kg": item.price_per_kg,
                    "total_price": item.total_price,
                }
            )

        address_text = ""
        if order.address:
            address_text = order.address.address or ""
        elif order.latitude and order.longitude:
            address_text = f"Lat: {order.latitude}, Lng: {order.longitude}"

        return Response(
            {
                "order_id": order.order_id,
                "status": order.status,
                "customer_name": order.customer_name,
                "phone": order.phone,
                "pickup_date": order.pickup_date,
                "time_slot": order.time_slot,
                "address_text": address_text,
                "partner": order.assigned_partner.name
                if order.assigned_partner
                else None,
                "otp": order.otp if not is_partner else None,
                "otp_verified": order.otp_verified,
                "latitude": order.latitude,
                "longitude": order.longitude,
                "partner_latitude": order.partner_latitude,
                "partner_longitude": order.partner_longitude,
                "customer_amount": order.customer_amount,
                "partner_amount": order.partner_amount,
                "commission": order.commission,
                "items": items,
                "scrap_types": [i["scrap_type"] for i in items],
                "image": request.build_absolute_uri(order.image.url) if order.image and getattr(order.image, "name", None) else None,
            }
        )
    except Exception as e:
        return Response({"error": "Order not found"})


# 1️⃣3️⃣ GET ORDERS
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def get_orders(request):
    user = request.user
    customer = Customer.objects.filter(phone=user.username).first()
    is_partner = Partner.objects.filter(phone=request.user.username).exists()

    if customer:
        orders = Order.objects.filter(customer=customer).order_by("-created_at")
    else:
        orders = Order.objects.filter(status="pending").order_by("-created_at")

    data = []
    try:
        for order in orders:
            items = []
            for item in order.orderitem_set.all():
                items.append(
                    {
                        "id": item.id,
                        "scrap_type": item.scrap_type,
                        "weight": item.weight,
                        "price_per_kg": item.price_per_kg,
                        "total_price": item.total_price,
                    }
                )

            address_text = ""
            if order.address:
                address_text = order.address.address or ""
            elif order.latitude and order.longitude:
                address_text = f"Lat: {order.latitude}, Lng: {order.longitude}"

            data.append(
                {
                    "id": order.order_id,
                    "order_id": order.order_id,
                    "customer_name": order.customer_name,
                    "phone": order.phone,
                    "scrap_types": [i["scrap_type"] for i in items],
                    "items": items,
                    "description": order.description,
                    "pickup_date": order.pickup_date,
                    "time_slot": order.time_slot,
                    "scheduled_date": order.pickup_date,
                    "status": order.status,
                    "otp": order.otp if not is_partner else None,
                    "otp_verified": order.otp_verified,
                    "created_at": order.created_at,
                    "latitude": order.latitude,
                    "longitude": order.longitude,
                    "address_text": address_text,
                    "customer_amount": order.customer_amount,
                    "partner_amount": order.partner_amount,
                    "commission": order.commission,
                    "image": request.build_absolute_uri(order.image.url)
                    if order.image and getattr(order.image, "name", None)
                    else None,
                }
            )
    except Exception as e:
        logger.error(f"[ORDERS] GET_ORDERS_ERROR: {str(e)}")
        return Response({"error": str(e)}, status=500)

    return Response(data)


# 1️⃣4️⃣ GET ORDER STATUS HISTORY
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def get_order_status_history(request, order_id):
    try:
        order = Order.objects.get(order_id=order_id)
    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)

    history = order.orderstatushistory_set.all().order_by("-timestamp")

    data = [
        {
            "status": h.status,
            "timestamp": h.timestamp.isoformat() if h.timestamp else None,
        }
        for h in history
    ]

    return Response(data)


# 1️⃣5️⃣ GET ASSIGNED ORDERS
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def get_assigned_orders(request):
    partner = Partner.objects.filter(phone=request.user.username).first()
    if not partner:
        return Response({"error": "Partner not found"}, status=404)

    partner_id = partner.id

    orders = Order.objects.filter(
        assigned_partner_id=partner_id,
        status__in=[
            "assigned",
            "on_the_way",
            "arrived",
            "collecting",
            "invoice_submitted",
        ],
    ).order_by("-created_at")

    data = []
    for order in orders:
        items = []
        for item in order.orderitem_set.all():
            items.append(
                {
                    "id": item.id,
                    "scrap_type": item.scrap_type,
                    "weight": item.weight,
                    "price_per_kg": item.price_per_kg,
                    "total_price": item.total_price,
                }
            )

        address_text = ""
        if order.address:
            address_text = order.address.address or ""
        elif order.latitude and order.longitude:
            address_text = f"Lat: {order.latitude}, Lng: {order.longitude}"

        data.append(
            {
                "order_id": order.order_id,
                "customer_name": order.customer_name,
                "phone": order.phone,
                "scrap_types": [i["scrap_type"] for i in items],
                "items": items,
                "pickup_date": order.pickup_date,
                "time_slot": order.time_slot,
                "status": order.status,
                "otp_verified": order.otp_verified,
                "created_at": order.created_at,
                "scheduled_date": order.pickup_date,
                "latitude": order.latitude,
                "longitude": order.longitude,
                "address_text": address_text,
                "customer_amount": order.customer_amount,
                "partner_amount": order.partner_amount,
                "commission": order.commission,
            }
        )

    return Response(data)


# 1️⃣6️⃣ GET ORDER HISTORY
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def get_order_history(request):
    partner = Partner.objects.filter(phone=request.user.username).first()
    if not partner:
        partner_id = request.GET.get("partner_id")
    else:
        partner_id = partner.id

    status_filter = request.GET.get("status", "completed")

    orders = Order.objects.filter(
        assigned_partner_id=partner_id, status=status_filter
    ).order_by("-created_at")

    data = []
    for order in orders:
        items = []
        for item in order.orderitem_set.all():
            items.append(
                {
                    "scrap_type": item.scrap_type,
                    "weight": item.weight,
                }
            )

        data.append(
            {
                "order_id": order.order_id,
                "customer_name": order.customer_name,
                "scrap_types": [i["scrap_type"] for i in items]
                if items
                else order.scrap_types,
                "pickup_date": order.pickup_date,
                "time_slot": order.time_slot,
                "status": order.status,
                "created_at": order.created_at,
                "latitude": order.latitude,
                "longitude": order.longitude,
                "customer_amount": order.customer_amount,
                "partner_amount": order.partner_amount,
                "commission": order.commission,
            }
        )

    return Response(data)


# 1️⃣7️⃣ ADMIN: REASSIGN ORDER (for stuck orders / disconnect handling)
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def reassign_order(request, order_id):
    """Admin endpoint to reassign a stuck order to another partner or back to pending."""
    new_partner_id = request.data.get("partner_id")
    reset_to_pending = request.data.get("reset_to_pending", False)

    try:
        with transaction.atomic():
            order = Order.objects.select_for_update().get(order_id=order_id)

            if order.status in ["completed", "cancelled"]:
                return Response(
                    {"error": "Cannot reassign completed/cancelled orders"}, status=400
                )

            old_partner_id = order.assigned_partner_id

            if reset_to_pending:
                order.status = "pending"
                order.assigned_partner = None
                order.assigned_at = None
                order.on_the_way_at = None
                log_order_event(
                    order_id, "ADMIN_RESET", details=f"From partner {old_partner_id}"
                )
            elif new_partner_id:
                new_partner = Partner.objects.get(id=new_partner_id)
                order.assigned_partner = new_partner
                order.assigned_at = timezone.now()
                order.status = "assigned"
                log_order_event(
                    order_id,
                    "ADMIN_REASSIGNED",
                    details=f"From {old_partner_id} to {new_partner_id}",
                )

            order.save()

        return Response({"message": "Order reassigned", "status": order.status})

    except Order.DoesNotExist:
        return Response({"error": "Order not found"}, status=404)
    except Partner.DoesNotExist:
        return Response({"error": "Partner not found"}, status=404)


# 1️⃣8️⃣ ORPHAN ORDERS CLEANUP (can be called by cron job)
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def cleanup_stuck_orders(request):
    """Reset orders stuck in on_the_way/arrived/collecting for too long."""
    timeout_hours = int(request.data.get("timeout_hours", 24))

    cutoff_time = timezone.now() - timezone.timedelta(hours=timeout_hours)

    stuck_orders = Order.objects.filter(
        status__in=["on_the_way", "arrived", "collecting"],
        updated_at__lt=cutoff_time,
    )

    count = stuck_orders.count()

    for order in stuck_orders:
        log_order_event(
            order.order_id,
            "CLEANUP_STUCK",
            details=f"Reset after {timeout_hours}h timeout",
        )

    stuck_orders.update(
        status="pending",
        assigned_partner=None,
        assigned_at=None,
        on_the_way_at=None,
        arrived_at=None,
        collection_started_at=None,
    )

    return Response({"message": f"Reset {count} stuck orders"})
