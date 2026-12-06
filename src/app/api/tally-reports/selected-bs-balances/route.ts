import { NextRequest } from 'next/server';
import { tallyReportsPost } from '../tallyReportsClient';

// POST /api/tally-reports/selected-bs-balances?file_name=&start_date=&end_date=&mode=
//   → POST {TALLY_REPORTS_API_BASE_URL}/selected-bs-balances/?...
export async function POST(req: NextRequest) {
  const qs = new URLSearchParams();
  const sp = req.nextUrl.searchParams;
  for (const key of ['file_name', 'start_date', 'end_date', 'mode']) {
    const v = sp.get(key);
    if (v !== null) qs.set(key, v);
  }
  return tallyReportsPost('/selected-bs-balances/', qs);
}
