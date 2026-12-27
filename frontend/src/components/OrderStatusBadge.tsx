'use client';

import SimpleBadge from '@/components/SimpleBadge';
import { OrderStatus } from '@/types';
import { ORDER_STATUS_COLORS, ORDER_STATUS_LABELS } from '@/lib/orders';

export default function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <SimpleBadge text={ORDER_STATUS_LABELS[status]} color={ORDER_STATUS_COLORS[status]} />;
}
