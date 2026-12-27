from datetime import datetime
from pydantic import BaseModel

from app.models.order import OrderStatus


class OrderItemResponse(BaseModel):
    id: int
    product_id: int | None
    product_name: str | None
    quantity: int
    price: int  # ціна на момент покупки (в центах)


class OrderResponse(BaseModel):
    id: int
    status: OrderStatus
    total_price: int
    created_at: datetime
    items: list[OrderItemResponse]


# Адмін бачить ще чиє це замовлення
class AdminOrderResponse(OrderResponse):
    user_id: int


class OrderStatusUpdate(BaseModel):
    status: OrderStatus
