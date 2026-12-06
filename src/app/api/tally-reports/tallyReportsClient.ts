import { NextResponse } from 'next/server';

const BASE = process.env.TALLY_REPORTS_API_BASE_URL || '';
// No key was supplied for this API — kept here (with a safe empty fallback) so one
// can be added later without touching the routes that call this helper.
const API_KEY = process.env.TALLY_REPORTS_API_KEY || '';

/**
 * Proxies a query-params-only POST (no request body) to the Tally Reports API
 * (testdl123) — e.g. /ebit-interest-report/, /selected-bs-balances/, whose inputs
 * are all query params. Routed server-side since the key (once one exists)
 * shouldn't reach the browser bundle.
 */
export async function tallyReportsPost(path: string, searchParams?: URLSearchParams) {
  try {
    const qs = searchParams && searchParams.toString() ? `?${searchParams.toString()}` : '';
    const res = await fetch(`${BASE}${path}${qs}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        ...(API_KEY ? { 'X-API-Key': API_KEY } : {}),
      },
      cache: 'no-store',
    });
    const data = await res.json().catch(() => ({}));
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json({ detail: 'Failed to reach the Tally Reports API.' }, { status: 502 });
  }
}
