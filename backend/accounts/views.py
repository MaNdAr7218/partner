from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth.models import User
from .models import Customer
from partners.models import Partner
import random

@api_view(['POST'])
@permission_classes([AllowAny])
def send_otp(request):
    phone = request.data.get('phone')
    if not phone:
        return Response({"error": "Phone number is required"}, status=400)
    
    otp = str(random.randint(1000, 9999))
    # In a real scenario, you would save this OTP or send it via SMS
    
    return Response({
        "message": "OTP sent successfully", 
        "otp": otp # For development only
    })

@api_view(['POST'])
@permission_classes([AllowAny])
def verify_otp(request):
    print("REQUEST DATA:", request.data)
    phone = request.data.get('phone')
    otp = request.data.get('otp')
    role = request.data.get('role', 'customer') # 'customer' or 'partner'
    
    if not phone or not otp:
        return Response({"error": "Phone number and OTP are required"}, status=400)
        
    # Hardcoded OTP for development
    if otp != "1234":
        return Response({"error": "Invalid OTP. Use 1234."}, status=400)
        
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
        "user_id": user_internal_id, # return the specific app model ID
        "name": name,
        "access_token": str(refresh.access_token),
        "refresh_token": str(refresh)
    }
    if role == 'partner':
        response_data['status'] = partner.status
        
    return Response(response_data)
