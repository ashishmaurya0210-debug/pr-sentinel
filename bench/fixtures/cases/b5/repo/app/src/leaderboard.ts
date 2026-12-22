export interface CustomerStats {
  customerId: string;
  name: string;
  orderCount: number;
  spendCents: number;
}

export function topByOrderCount(stats: CustomerStats[], n: number): CustomerStats[] {
  return [...stats].sort((a, b) => b.orderCount - a.orderCount).slice(0, n);
}

export function topBySpend(stats: CustomerStats[], n: number): CustomerStats[] {
  return stats.sort((a, b) => b.spendCents - a.spendCents).slice(0, n);
}

export function spendShare(stats: CustomerStats[], customerId: string): number {
  const total = stats.reduce((sum, s) => sum + s.spendCents, 0);
  const mine = stats.find((s) => s.customerId === customerId)?.spendCents ?? 0;
  return total === 0 ? 0 : mine / total;
}
