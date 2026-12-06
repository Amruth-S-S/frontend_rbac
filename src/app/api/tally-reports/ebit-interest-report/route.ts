import { NextRequest } from 'next/server';
import { tallyReportsPost } from '../tallyReportsClient';

// POST /api/tally-reports/ebit-interest-report?file_name=&start_date=&end_date=&mode=
//   → POST {TALLY_REPORTS_API_BASE_URL}/ebit-interest-report/?...
export async function POST(req: NextRequest) {
  const qs = new URLSearchParams();
  const sp = req.nextUrl.searchParams;
  for (const key of ['file_name', 'start_date', 'end_date', 'mode']) {
    const v = sp.get(key);
    if (v !== null) qs.set(key, v);
  }
  return tallyReportsPost('/ebit-interest-report/', qs);
}
