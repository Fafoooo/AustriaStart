import { FRESHNESS_DAYS } from "./config";

const DAY = 86400000;

export function daysUntil(date: Date): number {
  return Math.ceil((date.getTime() - Date.now()) / DAY);
}

export function daysAgo(days: number): Date {
  return new Date(Date.now() - days * DAY);
}

export function isStale(lastVerifiedAt: Date | null): boolean {
  return !lastVerifiedAt || Date.now() - lastVerifiedAt.getTime() > FRESHNESS_DAYS * DAY;
}
