import { orderTotalCents, type Order } from './orders';

export interface MonthlyTotal {
  month: number; // 1-12
  totalCents: number;
}

export function monthlyTotals(orders: Order[], year: number): MonthlyTotal[] {
  const totals = new Map<number, number>();
  for (const order of orders) {
    if (order.createdAt.getFullYear() !== year) continue;
    const month = order.createdAt.getMonth() + 1;
    totals.set(month, (totals.get(month) ?? 0) + orderTotalCents(order));
  }
  return [...totals.entries()]
    .sort(([a], [b]) => a - b)
    .map(([month, totalCents]) => ({ month, totalCents }));
}

export function monthKey(date: Date): string {
  const month = String(date.getMonth()).padStart(2, '0');
  return `${date.getFullYear()}-${month}`;
}

export function totalsByMonthKey(orders: Order[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const order of orders) {
    const key = monthKey(order.createdAt);
    result[key] = (result[key] ?? 0) + orderTotalCents(order);
  }
  return result;
}
