import { z } from 'zod';

export const NameSchema = z.object({
  ta: z.string().min(1).max(120),
  en: z.string().min(1).max(120),
  hi: z.string().min(1).max(120),
});

const HHMM = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24-hour)');

export const StopRefSchema = z.object({
  stopId: z.string().min(1).max(40),
  name: NameSchema,
  seq: z.number().int().min(1),
});

export const RouteSchema = z
  .object({
    name: NameSchema,
    from: NameSchema,
    to: NameSchema,
    active: z.boolean(),
    order: z.number().int(),
    /** Optional official bus number shown in search results. */
    busNumber: z.string().min(1).max(12).optional(),
    stopIds: z.array(z.string().min(1).max(40)).min(2).max(60),
    stops: z.array(StopRefSchema).min(2).max(60),
  })
  .refine((r) => r.stops.every((s) => r.stopIds.includes(s.stopId)), {
    message: 'Every stop in "stops" must also appear in "stopIds"',
  });

export const StopSchema = z.object({
  name: NameSchema,
  routeIds: z.array(z.string()),
});

export const DepartureSchema = z.object({
  stopId: z.string().min(1).max(40),
  time: HHMM,
});

export const TripSchema = z.object({
  tripId: z.string().min(1).max(40),
  days: z.enum(['daily', 'weekdays']),
  departures: z.array(DepartureSchema).min(1).max(200),
});

export const TimingsSchema = z.object({
  source: z.string().min(1).max(60),
  trips: z.array(TripSchema).max(300),
});

export const LatestSchema = z.object({
  trips: z.record(z.record(HHMM)),
  reportCount: z.number().int().min(0),
  label: z.string().optional(),
  updatedAt: z.any().optional(),
});

export type RouteData = z.infer<typeof RouteSchema>;
export type Route = RouteData & { id: string };
export type Timings = z.infer<typeof TimingsSchema>;
export type Latest = z.infer<typeof LatestSchema>;
export type StopData = z.infer<typeof StopSchema>;
