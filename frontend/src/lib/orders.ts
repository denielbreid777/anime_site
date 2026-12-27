import { OrderStatus } from '@/types';

// Ціна в центах -> "$19.99"
export function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Очікує оплати',
  paid: 'Оплачено',
  shipped: 'Відправлено',
  delivered: 'Доставлено',
  cancelled: 'Скасовано',
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  pending: '#f59e0b',
  paid: '#66FCF1',
  shipped: '#45A29E',
  delivered: '#22c55e',
  cancelled: '#ef4444',
};

// Ті самі правила, що в бекенді: статус іде тільки вперед
export const ALLOWED_STATUS_CHANGES: Record<OrderStatus, OrderStatus[]> = {
  pending: ['paid', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

// Текст кнопки для переходу в статус
export const STATUS_ACTION_LABELS: Record<OrderStatus, string> = {
  pending: 'Очікує оплати',
  paid: 'Позначити оплаченим',
  shipped: 'Відправити',
  delivered: 'Доставлено',
  cancelled: 'Скасувати',
};

// Кроки для "трекера" замовлення
export const ORDER_STEPS: OrderStatus[] = ['pending', 'paid', 'shipped', 'delivered'];
