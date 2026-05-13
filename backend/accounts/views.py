from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth.models import User
from django.conf import settings
from .models import Customer
from partners.models import Partner
import requests
import random


@api_view(['POST'])
@permission_classes([AllowAny])
def send_otp(request):
    phone = request.data.get('phone')
    if not phone:
        return Response({"error": "Phone number is required"}, status=400)
    
    # ── If MSG91 is configured, send real OTP ──
    if settings.MSG91_AUTH_KEY and settings.MSG91_TEMPLATE_ID:
        try:
            url = "https://control.msg91.com/api/v5/otp"
            params = {
                "template_id": settings.MSG91_TEMPLATE_ID,
                "mobile": f"91{phone}",
                "authkey": settings.MSG91_AUTH_KEY,
                "otp_length": "4",
            }
            res = requests.post(url, params=params)
            data = res.json()
            
            if data.get("type") == "success":
                return Response({"message": "OTP sent successfully"})
            else:
                print(f"MSG91 send_otp error: {data}")
                return Response({"error": "Failed to send OTP. Please try again."}, status=500)
        except Exception as e:
            print(f"MSG91 send_otp exception: {e}")
            return Response({"error": "SMS service unavailable"}, status=500)
    
    # ── Fallback: Dev mode (MSG91 not configured) ──
    otp = str(random.randint(1000, 9999))
    print(f"[DEV MODE] OTP for {phone}: {otp} (use 1234 to verify)")
    return Response({
        "message": "OTP sent successfully (dev mode)", 
        "otp": otp  # Only returned in dev mode
    })


@api_view(['POST'])
@permission_classes([AllowAny])
def verify_otp(request):
    print("REQUEST DATA:", request.data)
    phone = request.data.get('phone')
    otp = request.data.get('otp')
    role = request.data.get('role', 'customer')
    
    if not phone or not otp:
        return Response({"error": "Phone number and OTP are required"}, status=400)
    
    # ── If MSG91 is configured, verify with MSG91 ──
    if settings.MSG91_AUTH_KEY and settings.MSG91_TEMPLATE_ID:
        try:
            url = "https://control.msg91.com/api/v5/otp/verify"
            params = {
                "otp": otp,
                "mobile": f"91{phone}",
                "authkey": settings.MSG91_AUTH_KEY,
            }
            res = requests.get(url, params=params)
            data = res.json()
            
            if data.get("type") != "success":
                return Response({"error": "Invalid or expired OTP"}, status=400)
        except Exception as e:
            print(f"MSG91 verify_otp exception: {e}")
            return Response({"error": "OTP verification service unavailable"}, status=500)
    else:
        # ── Fallback: Dev mode – accept hardcoded OTP ──
        if otp != "1234":
            return Response({"error": "Invalid OTP. Use 1234 in dev mode."}, status=400)
        
    # 1. Get or create Django built-in User (for SimpleJWT)
    user, created = User.objects.get_or_create(username=phone)
    
    # 2. Get or create the specific Role App instance (Customer or Partner)
    if role == 'partner':
        partner, _ = Partner.objects.get_or_create(
            phone=phone,
            defaults={'name': 'Partner User'}
        )
        user_internal_id = partner.id
        name = partner.name
    else:
        customer, _ = Customer.objects.get_or_create(
            phone=phone,
            defaults={'name': 'Customer User'}
        )
        user_internal_id = customer.id
        name = customer.name
        
    # Generate JWT tokens for the User
    refresh = RefreshToken.for_user(user)
    
    # 4. Return tokens
    response_data = {
        "message": "OTP verified",
        "user_id": user_internal_id,  # return the specific app model ID
        "name": name,
        "access_token": str(refresh.access_token),
        "refresh_token": str(refresh)
    }
    if role == 'partner':
        response_data['status'] = partner.status
        
    return Response(response_data)


@api_view(['POST'])
@permission_classes([AllowAny])
def resend_otp(request):
    """Resend OTP via MSG91 retry API, or fallback to send_otp in dev mode."""
    phone = request.data.get('phone')
    retry_type = request.data.get('retry_type', 'text')  # 'text' or 'voice'
    
    if not phone:
        return Response({"error": "Phone number is required"}, status=400)
    
    # ── If MSG91 is configured, use retry endpoint ──
    if settings.MSG91_AUTH_KEY and settings.MSG91_TEMPLATE_ID:
        try:
            url = "https://control.msg91.com/api/v5/otp/retry"
            params = {
                "mobile": f"91{phone}",
                "authkey": settings.MSG91_AUTH_KEY,
                "retrytype": retry_type,
            }
            res = requests.post(url, params=params)
            data = res.json()
            
            if data.get("type") == "success":
                return Response({"message": "OTP resent successfully"})
            else:
                print(f"MSG91 resend error: {data}")
                return Response({"error": "Failed to resend OTP"}, status=500)
        except Exception as e:
            print(f"MSG91 resend exception: {e}")
            return Response({"error": "SMS service unavailable"}, status=500)
    
    # ── Fallback: Dev mode ──
    print(f"[DEV MODE] Resend OTP for {phone}: use 1234")
    return Response({"message": "OTP resent (dev mode)"})
