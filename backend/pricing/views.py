from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from .models import ScrapCategory, ScrapItem, PartnerScrapPrice, PriceUpdateRequest
from partners.models import Partner


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_user_prices(request):
    categories = ScrapCategory.objects.all()
    data = []

    for cat in categories:
        items = []
        for item in cat.items.filter(is_active=True):
            items.append({
                'id': item.id,
                'name': item.name,
                'price_type': item.price_type,
                'user_price': float(item.user_price),
                'user_price_min': float(item.user_price_min) if item.user_price_min else None,
                'user_price_max': float(item.user_price_max) if item.user_price_max else None,
            })
        
        if items:
            data.append({
                'category': cat.name,
                'category_id': cat.id,
                'items': items,
            })
    return Response(data)

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_partner_prices(request):
    partner = Partner.objects.filter(phone=request.user.username).first()
    if not partner:
        return Response({"error": "Partner not found"}, status=404)

    categories = ScrapCategory.objects.all()
    data = []

    for cat in categories:
        items = []
        for item in cat.items.filter(is_active=True):
            custom_price_obj = PartnerScrapPrice.objects.filter(partner=partner, scrap_item=item).first()

            p_price_type = custom_price_obj.price_type if custom_price_obj else item.price_type
            p_price = float(custom_price_obj.price) if (custom_price_obj and custom_price_obj.price) else float(item.partner_price)
            p_price_min = float(custom_price_obj.price_min) if (custom_price_obj and custom_price_obj.price_min) else (float(item.partner_price_min) if item.partner_price_min else None)
            p_price_max = float(custom_price_obj.price_max) if (custom_price_obj and custom_price_obj.price_max) else (float(item.partner_price_max) if item.partner_price_max else None)

            items.append({
                'id': item.id,
                'name': item.name,
                'price_type': p_price_type,
                'user_price': float(item.user_price),
                'user_price_min': float(item.user_price_min) if item.user_price_min else None,
                'user_price_max': float(item.user_price_max) if item.user_price_max else None,
                'partner_price': p_price,
                'partner_price_min': p_price_min,
                'partner_price_max': p_price_max,
            })
        
        if items:
            data.append({
                'category': cat.name,
                'category_id': cat.id,
                'items': items,
            })
    return Response(data)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def request_price_update(request):
    partner = Partner.objects.filter(phone=request.user.username).first()
    if not partner:
        return Response({"error": "Partner not found"}, status=404)
        
    item_id = request.data.get('item_id')
    requested_price = request.data.get('requested_price')
    
    if not item_id or not requested_price:
        return Response({"error": "item_id and requested_price are required"}, status=400)
        
    scrap_item = ScrapItem.objects.filter(id=item_id).first()
    if not scrap_item:
        return Response({"error": "Scrap item not found"}, status=404)
        
    PriceUpdateRequest.objects.create(
        partner=partner,
        scrap_item=scrap_item,
        requested_price=requested_price,
        status='pending'
    )
    return Response({"message": "Price update requested successfully"})

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_price_requests(request):
    # Only allow admin or staff - for simplicity, returning all pending requests
    requests = PriceUpdateRequest.objects.filter(status='pending').order_by('-created_at')
    data = []
    for req in requests:
        data.append({
            'id': req.id,
            'partner_id': req.partner.id,
            'partner_name': req.partner.name,
            'item_id': req.scrap_item.id,
            'item_name': req.scrap_item.name,
            'current_price': float(req.scrap_item.partner_price),
            'requested_price': float(req.requested_price),
            'status': req.status,
            'created_at': req.created_at
        })
    return Response(data)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def approve_price_request(request, request_id):
    action = request.data.get('action') # 'approve' or 'reject'
    try:
        req = PriceUpdateRequest.objects.get(id=request_id, status='pending')
    except PriceUpdateRequest.DoesNotExist:
        return Response({"error": "Request not found or already processed"}, status=404)
        
    if action == 'approve':
        req.status = 'approved'
        req.save()
        
        # Update or create the partner scrap price
        PartnerScrapPrice.objects.update_or_create(
            partner=req.partner,
            scrap_item=req.scrap_item,
            defaults={
                'price': req.requested_price,
                'price_type': req.scrap_item.price_type
            }
        )
        return Response({"message": "Price updated successfully"})
    elif action == 'reject':
        req.status = 'rejected'
        req.save()
        return Response({"message": "Price request rejected"})
    else:
        return Response({"error": "Invalid action"}, status=400)
