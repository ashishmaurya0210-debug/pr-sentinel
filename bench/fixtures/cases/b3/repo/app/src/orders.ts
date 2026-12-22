export interface Customer {
  id: string;
  name: string;
  email: string;
}

export interface OrderItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export interface Order {
  id: string;
  items: OrderItem[];
  customer?: Customer; // guest checkout has no customer
  createdAt: Date;
}

export function orderTotalCents(order: Order): number {
  return order.items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0);
}

export function orderLabel(order: Order): string {
  const who = order.customer ? order.customer.name : 'Guest';
  return `#${order.id} (${who})`;
}

export function orderSummary(order: Order): string {
  const total = (orderTotalCents(order) / 100).toFixed(2);
  const itemCount = order.items.reduce((n, item) => n + item.quantity, 0);
  return `Order #${order.id}: ${itemCount} item(s), ${total}, receipt sent to ${order.customer.email}`;
}
