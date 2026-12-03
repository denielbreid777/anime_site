from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from app.models.user import User
from app.models.order import Order
from app.core.dependencies import get_current_user
from app.schemas.order import OrderResponse, OrderItemResponse
from app.crud.order import create_order


router = APIRouter(prefix="/orders", tags=["Orders"])


# Замовлення + товари з назвами (як в кошику)
def make_order_response(order: Order):
    items = []
    for item in order.items:
        items.append(OrderItemResponse(
            id=item.id,
            product_id=item.product_id,
            product_name=item.product.name if item.product else None,
            quantity=item.quantity,
            price=item.price,
        ))
    return OrderResponse(
        id=order.id,
        status=order.status,
        total_price=order.total_price,
        created_at=order.created_at,
        items=items,
    )


# Оформити замовлення з кошика
@router.post("",
             response_model=OrderResponse,
             status_code=status.HTTP_201_CREATED,
             responses={
                 status.HTTP_400_BAD_REQUEST: {"description": "Cart is empty / product not available / not enough stock"},
                 status.HTTP_401_UNAUTHORIZED: {"description": "Token is required"}
             })
async def create_order_route(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    order, error = await create_order(user.id, db)
    if error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=error)
    return make_order_response(order)
