import { describe, expect, it } from 'vitest';
import { buildReportRows } from '../../src/lib/export';
import type { AdminReport } from '../../src/lib/reports';

describe('admin export rows', () => {
  it('formats times in Vellore time and omits the reporter identity', () => {
    const rows = buildReportRows(
      [
        {
          id: 'x1',
          routeId: 'R1',
          stopId: 'S1',
          tripId: 'T1',
          status: 'valid',
          uid: 'secret-user-id',
          appVersion: '1.0.0',
          // 04:35 UTC on 22 Dec = 10:05 IST
          createdAt: new Date('2026-12-22T04:35:00Z'),
          busSeenAt: new Date('2026-12-22T04:32:00Z'),
        } satisfies AdminReport,
      ],
      { route: () => 'SAMPLE route 1', stop: () => 'SAMPLE stop A' },
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]['Date (IST)']).toBe('2026-12-22');
    expect(rows[0]['Time reported (IST)']).toBe('10:05');
    expect(rows[0]['Bus seen (IST)']).toBe('10:02');
    expect(rows[0].Route).toBe('SAMPLE route 1');
    expect(Object.values(rows[0])).not.toContain('secret-user-id');
  });
});
