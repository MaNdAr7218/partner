from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from .models import ScrapCategory, ScrapItem, PartnerScrapPrice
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

