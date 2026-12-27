from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from app.models.user import User
from app.models.order import Order, OrderStatus
from app.core.dependencies import get_admin_user
from app.schemas.order import AdminOrderResponse, OrderItemResponse, OrderStatusUpdate
from app.schemas.product import ProductResponse
from app.schemas.user import UserRespons, UserAdminUpdate
from app.crud.order import get_all_orders, get_any_order_by_id, update_order_status
from app.crud.product import get_all_products
from app.crud.user import get_users, set_user_admin


# Все тут тільки для адміна
router = APIRouter(prefix="/admin", tags=["Admin"])


def make_admin_order_response(order: Order):
    items = []
    for item in order.items:
        items.append(OrderItemResponse(
            id=item.id,
            product_id=item.product_id,
            product_name=item.product.name if item.product else None,
            quantity=item.quantity,
            price=item.price))
    return AdminOrderResponse(
        id=order.id,
        user_id=order.user_id,
        status=order.status,
        total_price=order.total_price,
        created_at=order.created_at,
        items=items,
    )


# ---------- Замовлення ----------

# Всі замовлення + фільтр ?status=paid
@router.get("/orders",
            response_model=list[AdminOrderResponse],
            status_code=status.HTTP_200_OK,
            responses={
                status.HTTP_401_UNAUTHORIZED: {"description": "Token is required"},
                status.HTTP_403_FORBIDDEN: {"description": "Only admin can see all orders"}
            })
async def get_all_orders_route(status_filter: OrderStatus | None = Query(default=None, alias="status"), db: AsyncSession = Depends(get_db),
                               user: User = Depends(get_admin_user)):
    orders = await get_all_orders(db, status_filter)
    return [make_admin_order_response(order) for order in orders]


@router.get("/orders/{order_id}",
            response_model=AdminOrderResponse,
            status_code=status.HTTP_200_OK,
            responses={
                status.HTTP_400_BAD_REQUEST: {"description": "Invalid order ID"},
                status.HTTP_401_UNAUTHORIZED: {"description": "Token is required"},
                status.HTTP_403_FORBIDDEN: {"description": "Only admin can see this order"},
                status.HTTP_404_NOT_FOUND: {"description": "Order not found"}
            })
async def get_any_order_route(order_id: int, db: AsyncSession = Depends(get_db),
                              user: User = Depends(get_admin_user)):
    if order_id <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid order ID")

    order = await get_any_order_by_id(order_id, db)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return make_admin_order_response(order)


# Змінити статус: pending -> paid -> shipped -> delivered (або cancelled)
@router.patch("/orders/{order_id}",
              response_model=AdminOrderResponse,
              status_code=status.HTTP_200_OK,
              responses={
                  status.HTTP_400_BAD_REQUEST: {"description": "Invalid order ID / wrong status change"},
                  status.HTTP_401_UNAUTHORIZED: {"description": "Token is required"},
                  status.HTTP_403_FORBIDDEN: {"description": "Only admin can change order status"},
                  status.HTTP_404_NOT_FOUND: {"description": "Order not found"},
                  status.HTTP_422_UNPROCESSABLE_CONTENT: {"description": "Data validation error"}
              })
async def update_order_status_route(order_id: int, data: OrderStatusUpdate, db: AsyncSession = Depends(get_db),
                                    user: User = Depends(get_admin_user)):
    if order_id <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid order ID")

    order, error = await update_order_status(order_id, data.status, db)
    if error:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=error)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return make_admin_order_response(order)


# ---------- Товари ----------

# Всі товари разом зі схованими. ?is_active=false - тільки сховані
@router.get("/products",
            response_model=list[ProductResponse],
            status_code=status.HTTP_200_OK,
            responses={
                status.HTTP_401_UNAUTHORIZED: {"description": "Token is required"},
                status.HTTP_403_FORBIDDEN: {"description": "Only admin can see hidden products"}
            })
async def get_all_products_route(is_active: bool | None = None, db: AsyncSession = Depends(get_db),
                                 user: User = Depends(get_admin_user)):
    products = await get_all_products(db, is_active)
    return products


# ---------- Юзери ----------

@router.get("/users",
            response_model=list[UserRespons],
            status_code=status.HTTP_200_OK,
            responses={
                status.HTTP_401_UNAUTHORIZED: {"description": "Token is required"},
                status.HTTP_403_FORBIDDEN: {"description": "Only admin can see users"}
            })
async def get_users_route(db: AsyncSession = Depends(get_db), user: User = Depends(get_admin_user)):
    users = await get_users(db)
    return users


# Зробити адміном або забрати права (самому собі не можна, щоб не лишитись без адміна)
@router.patch("/users/{user_id}",
              response_model=UserRespons,
              status_code=status.HTTP_200_OK,
              responses={
                  status.HTTP_400_BAD_REQUEST: {"description": "Invalid user ID / can't change yourself"},
                  status.HTTP_401_UNAUTHORIZED: {"description": "Token is required"},
                  status.HTTP_403_FORBIDDEN: {"description": "Only admin can change users"},
                  status.HTTP_404_NOT_FOUND: {"description": "User not found"}
              })
async def set_user_admin_route(user_id: int, data: UserAdminUpdate, db: AsyncSession = Depends(get_db),
                               user: User = Depends(get_admin_user)):
    if user_id <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid user ID")
    if user_id == user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You can't change your own admin rights")

    res_user = await set_user_admin(user_id, data.is_admin, db)
    if res_user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return res_user
