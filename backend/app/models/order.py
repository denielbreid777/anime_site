import enum
from sqlalchemy import String, DateTime, Enum, ForeignKey, func
from typing import TYPE_CHECKING
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database import Base
from datetime import datetime

if TYPE_CHECKING:
    from app.models.order_item import OrderItem


class OrderStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"
    shipped = "shipped"
    delivered = "delivered"
    cancelled = "cancelled"


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    status: Mapped[OrderStatus] = mapped_column(Enum(OrderStatus), nullable=False, default=OrderStatus.pending, index=True)
    total_price: Mapped[int] = mapped_column(nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    # Товари в замовленні
    items: Mapped[list["OrderItem"]] = relationship(cascade="all, delete-orphan")
