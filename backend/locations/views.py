from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from accounts.models import Customer
from .models import CustomerAddress


from rest_framework import serializers

class CustomerAddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerAddress
        fields = '__all__'
        extra_kwargs = {
            'customer': {'required': False},
            'city': {'required': False}
        }

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def save_address(request):
    try:
        print("INCOMING ADDRESS DATA:", request.data)
        customer, _ = Customer.objects.get_or_create(phone=request.user.username, defaults={"name": request.user.first_name or "User"})

        data = request.data.copy()
        # Map payload `full_address` or `flat_no` + `street` to DB column `address`
        if 'flat_no' in data or 'street' in data:
            flat_no = data.get('flat_no', '')
            street = data.get('street', '')
            data['address'] = f"{flat_no}, {street}".strip(", ")
        elif 'full_address' in data:
            data['address'] = data['full_address']
            
        if 'city' not in data:
            data['city'] = 'Belagavi'

        serializer = CustomerAddressSerializer(data=data)
        if serializer.is_valid():
            CustomerAddress.objects.filter(customer=customer, is_default=True).update(is_default=False)
            addr = serializer.save(customer=customer, is_default=True)
            return Response({"message": "Address saved successfully", "id": addr.id}, status=201)
        
        print("SERIALIZER ERRORS:", serializer.errors)
        return Response(serializer.errors, status=400)

    except Exception as e:
        print("VIEW CRASH ERROR:", str(e))
        return Response({"error": str(e)}, status=400)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_addresses(request):
    customer, _ = Customer.objects.get_or_create(phone=request.user.username, defaults={"name": request.user.first_name or "User"})

    addresses = CustomerAddress.objects.filter(customer=customer).order_by('-is_default')
    data = []
    for addr in addresses:
        data.append({
            "id": addr.id,
            "address": addr.address,
            "city": addr.city,
            "landmark": addr.landmark,
            "pincode": addr.pincode,
            "latitude": float(addr.latitude) if addr.latitude else None,
            "longitude": float(addr.longitude) if addr.longitude else None,
            "is_default": addr.is_default,
        })
    return Response(data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_default_address(request):
    customer = Customer.objects.filter(phone=request.user.username).first()
    if not customer:
        return Response({"error": "Customer not found"}, status=404)

    addr = CustomerAddress.objects.filter(customer=customer, is_default=True).first()
    if not addr:
        # Fallback to most recent address
        addr = CustomerAddress.objects.filter(customer=customer).last()

    if not addr:
        return Response({"error": "No address found"}, status=404)

    return Response({
        "id": addr.id,
        "address": addr.address,
        "city": addr.city,
        "landmark": addr.landmark,
        "pincode": addr.pincode,
        "latitude": float(addr.latitude) if addr.latitude else None,
        "longitude": float(addr.longitude) if addr.longitude else None,
        "is_default": addr.is_default,
    })


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def update_address(request, address_id):
    customer = Customer.objects.filter(phone=request.user.username).first()
    if not customer:
        return Response({"error": "Customer not found"}, status=404)

    try:
        addr = CustomerAddress.objects.get(id=address_id, customer=customer)
    except CustomerAddress.DoesNotExist:
        return Response({"error": "Address not found"}, status=404)

    data = request.data
    if 'flat_no' in data or 'street' in data:
        flat_no = data.get('flat_no', '')
        street = data.get('street', '')
        addr.address = f"{flat_no}, {street}".strip(", ")
    if 'full_address' in data:
        addr.address = data['full_address']
    if 'landmark' in data:
        addr.landmark = data['landmark']
    if 'pincode' in data:
        addr.pincode = data['pincode']
    if 'city' in data:
        addr.city = data['city']
    if 'latitude' in data:
        addr.latitude = float(data['latitude']) if data['latitude'] else None
    if 'longitude' in data:
        addr.longitude = float(data['longitude']) if data['longitude'] else None
    if data.get('is_default'):
        CustomerAddress.objects.filter(customer=customer, is_default=True).update(is_default=False)
        addr.is_default = True

    addr.save()
    return Response({"message": "Address updated successfully"})
