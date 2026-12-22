export interface CustomerStats {
  customerId: string;
  name: string;
  orderCount: number;
  spendCents: number;
}

export function topByOrderCount(stats: CustomerStats[], n: number): CustomerStats[] {
  return [...stats].sort((a, b) => b.orderCount - a.orderCount).slice(0, n);
}
