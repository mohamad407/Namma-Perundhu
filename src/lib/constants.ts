export const APP_VERSION = '1.0.0';

/** One report per user per this window (mirrors the Firestore rule). */
export const REPORT_COOLDOWN_MS = 10 * 60 * 1000;
/** Offline reports older than this are rejected by the rules. */
export const REPORT_MAX_AGE_MS = 30 * 60 * 1000;
/** Admin "Update timings" looks back this far. */
export const LOOKBACK_MS = 3 * 60 * 60 * 1000;
/** A trip is only adjusted when at least this many valid reports exist. */
export const MIN_REPORTS = 3;
/** Reports further than this from the scheduled time are treated as invalid. */
export const MAX_REPORT_DEVIATION_MIN = 90;

export const PHOTO_MAX_BYTES = 200 * 1024;
export const PHOTO_MAX_DIM = 1280;

export const DAY_MS = 24 * 60 * 60 * 1000;
