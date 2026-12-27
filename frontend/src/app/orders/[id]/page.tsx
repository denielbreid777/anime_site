import { notFound } from 'next/navigation';
import OrderDetailContent from './OrderDetailContent';

interface OrderPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}

export default async function OrderPage({ params, searchParams }: OrderPageProps) {
  const { id } = await params;
  const { created } = await searchParams;
  const orderId = parseInt(id, 10);

  if (isNaN(orderId)) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#0B0C10]">
      <OrderDetailContent orderId={orderId} justCreated={created === '1'} />
    </div>
  );
}
