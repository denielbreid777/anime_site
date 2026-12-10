from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from app.models.user import User
from app.models.order import Order
from app.core.dependencies import get_current_user
from app.schemas.order import OrderResponse, OrderItemResponse
from app.crud.order import create_order, get_user_orders, get_order_by_id, cancel_order


router = APIRouter(prefix="/orders", tags=["Orders"])



def make_order_response(order: Order):
    items = []
    for item in order.items:
        items.append(OrderItemResponse(
            id=item.id,
            product_id=item.product_id,
            product_name=item.product.name if item.product else None,
            quantity=item.quantity,
            price=item.price))
    return OrderResponse(
        id=order.id,
        status=order.status,
        total_price=order.total_price,
        created_at=order.created_at,
        items=items,
    )


# Оформити  з коbhзини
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


# Мої замовлення
@router.get("",
            response_model=list[OrderResponse],
            status_code=status.HTTP_200_OK,
            responses={
                status.HTTP_401_UNAUTHORIZED: {"description": "Token is required"}
            })
async def get_orders_route(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    orders = await get_user_orders(user.id, db)
    return [make_order_response(order) for order in orders]


# Одне моє замовлення (чуже - 404)
@router.get("/{order_id}",
            response_model=OrderResponse,
            status_code=status.HTTP_200_OK,
            responses={
                status.HTTP_400_BAD_REQUEST: {"description": "Invalid order ID"},
                status.HTTP_401_UNAUTHORIZED: {"description": "Token is required"},
                status.HTTP_404_NOT_FOUND: {"description": "Order not found"}
            })
async def get_order_route(order_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if order_id <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid order ID")

    order = await get_order_by_id(order_id, user.id, db)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return make_order_response(order)


# Скасувати (тільки pending), товар повертається на склад
@router.post("/{order_id}/cancel",
             response_model=OrderResponse,
             status_code=status.HTTP_200_OK,
             responses={
                 status.HTTP_400_BAD_REQUEST: {"description": "Invalid order ID / only pending order can be cancelled"},
                 status.HTTP_401_UNAUTHORIZED: {"description": "Token is required"},
                 status.HTTP_404_NOT_FOUND: {"description": "Order not found"}
             })
async def cancel_order_route(order_id: int, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if order_id <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid order ID")

    order, error = await cancel_order(order_id, user.id, db)
    if error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=error)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return make_order_response(order)
