import type { Db } from './db';
import { orderTotalCents, type Order } from './orders';
import { getUser } from './users';

export class CheckoutError extends Error {}

export async function placeOrder(db: Db, userId: string, order: Order): Promise<string> {
  if (order.items.length === 0) throw new CheckoutError('Order has no items');

  const user = getUser(db, userId);
  if (!user) throw new CheckoutError('Unknown user');

  const totalCents = orderTotalCents(order);
  await db.query('INSERT INTO orders (id, user_id, total_cents) VALUES ($1, $2, $3)', [
    order.id,
    userId,
    totalCents,
  ]);
  return order.id;
}
