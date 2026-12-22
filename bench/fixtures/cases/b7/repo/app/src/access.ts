import type { Order } from './orders';
import type { User } from './users';

export function canViewOrder(user: User, order: Order): boolean {
  if (!user.active) return false;
  if (user.role === 'admin' || user.role === 'staff') return true;
  return order.customer?.id === user.id;
}

export function canEditOrder(user: User, order: Order): boolean {
  if (!user.active) return false;
  if (user.role === 'admin') return true;
  return user.role === 'staff' && order.customer !== undefined;
}
