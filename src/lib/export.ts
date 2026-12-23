import type { AdminReport } from './reports';
import { istNow, formatHHMM } from './time';

export type ReportRow = Record<string, string>;

/**
 * Admin Excel rows. The reporter's user ID is deliberately left out of the export.
 * Dates are shown in Vellore time.
 */
export function buildReportRows(
  reports: AdminReport[],
  names: { route: (routeId: string) => string; stop: (routeId: string, stopId: string) => string },
): ReportRow[] {
  return reports.map((r) => {
    const created = r.createdAt ? istNow(r.createdAt) : null;
    const seen = r.busSeenAt ? istNow(r.busSeenAt) : null;
    return {
      'Date (IST)': created ? created.dayKey : '',
      'Time reported (IST)': created ? formatHHMM(created.minutes) : '',
      'Bus seen (IST)': seen ? formatHHMM(seen.minutes) : '',
      Route: names.route(r.routeId),
      Stop: names.stop(r.routeId, r.stopId),
      'Trip ID': r.tripId ?? '',
      Status: r.status,
      'App version': r.appVersion ?? '',
    };
  });
}
