from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.cart import CartItem
from app.models.order import Order, OrderStatus
from app.models.order_item import OrderItem
from app.models.product import Product


# Замовлення разом з товарами (тільки своє)
async def get_order_by_id(order_id: int, user_id: int, db: AsyncSession):
    res_order = (await db.execute(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product))
        .where(Order.id == order_id, Order.user_id == user_id)
    )).scalar_one_or_none()
    return res_order


# Оформлення замовлення з кошика.
# Все за один commit: якщо щось не так - не зберігається нічого
async def create_order(user_id: int, db: AsyncSession):
    cart_items = (await db.execute(
        select(CartItem).where(CartItem.user_id == user_id)
    )).scalars().all()

    if not cart_items:
        return None, "Cart is empty"

    # Блокуємо товари поки оформлюємо (with_for_update),
    # щоб два юзери одночасно не купили останню фігурку
    product_ids = [item.product_id for item in cart_items]
    products = (await db.execute(
        select(Product).where(Product.id.in_(product_ids)).with_for_update()
    )).scalars().all()
    products_by_id = {product.id: product for product in products}

    # Спочатку все перевіряємо, потім вже міняємо
    total_price = 0
    for item in cart_items:
        product = products_by_id.get(item.product_id)
        if not product or not product.is_active:
            return None, f"Product {item.product_id} is not available"
        if product.stock < item.quantity:
            return None, f"Not enough stock for '{product.name}'"
        total_price += product.price * item.quantity

    created_order = Order(user_id=user_id, status=OrderStatus.pending, total_price=total_price)
    db.add(created_order)
    await db.flush()  # щоб отримати created_order.id до commit

    for item in cart_items:
        product = products_by_id[item.product_id]
        db.add(OrderItem(
            order_id=created_order.id,
            product_id=product.id,
            quantity=item.quantity,
            price=product.price,  # копіюємо ціну
        ))
        product.stock -= item.quantity
        await db.delete(item)  # чистимо кошик

    await db.commit()
    return await get_order_by_id(created_order.id, user_id, db), None


# Всі мої замовлення, нові зверху
async def get_user_orders(user_id: int, db: AsyncSession):
    res_orders = (await db.execute(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product))
        .where(Order.user_id == user_id)
        .order_by(Order.created_at.desc(), Order.id.desc())
    )).scalars().all()
    return res_orders


# Скасування - тільки поки pending. Товар повертаємо на склад
async def cancel_order(order_id: int, user_id: int, db: AsyncSession):
    finded_order = await get_order_by_id(order_id, user_id, db)

    if not finded_order:
        return None, None

    if finded_order.status != OrderStatus.pending:
        return None, "Only pending order can be cancelled"

    for item in finded_order.items:
        if item.product:
            item.product.stock += item.quantity

    finded_order.status = OrderStatus.cancelled
    await db.commit()
    return await get_order_by_id(order_id, user_id, db), None


# ---------- Адмін ----------

# Куди можна перейти з кожного статусу (тільки вперед)
ALLOWED_STATUS_CHANGES = {
    OrderStatus.pending: [OrderStatus.paid, OrderStatus.cancelled],
    OrderStatus.paid: [OrderStatus.shipped, OrderStatus.cancelled],
    OrderStatus.shipped: [OrderStatus.delivered],
    OrderStatus.delivered: [],
    OrderStatus.cancelled: [],
}


# Всі замовлення всіх юзерів + фільтр по статусу
async def get_all_orders(db: AsyncSession, order_status: OrderStatus | None = None):
    query = select(Order).options(selectinload(Order.items).selectinload(OrderItem.product))

    if order_status is not None:
        query = query.where(Order.status == order_status)

    res_orders = (await db.execute(query.order_by(Order.created_at.desc(), Order.id.desc()))).scalars().all()
    return res_orders


async def get_any_order_by_id(order_id: int, db: AsyncSession):
    res_order = (await db.execute(
        select(Order)
        .options(selectinload(Order.items).selectinload(OrderItem.product))
        .where(Order.id == order_id)
    )).scalar_one_or_none()
    return res_order


async def update_order_status(order_id: int, new_status: OrderStatus, db: AsyncSession):
    finded_order = await get_any_order_by_id(order_id, db)

    if not finded_order:
        return None, None

    if new_status not in ALLOWED_STATUS_CHANGES[finded_order.status]:
        return None, f"Can't change status from {finded_order.status.value} to {new_status.value}"

    # Скасували - повертаємо товар на склад
    if new_status == OrderStatus.cancelled:
        for item in finded_order.items:
            if item.product:
                item.product.stock += item.quantity

    finded_order.status = new_status
    await db.commit()
    return await get_any_order_by_id(order_id, db), None
