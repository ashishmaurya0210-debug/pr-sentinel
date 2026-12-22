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

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function canDeleteOrder(user: User, order: Order, now: Date = new Date()): boolean {
  if (!user.active) return false;
  if (user.role === 'admin') return true;
  const ageMs = now.getTime() - order.createdAt.getTime();
  return user.role === 'staff' && ageMs >= 0 && ageMs < ONE_DAY_MS;
}
