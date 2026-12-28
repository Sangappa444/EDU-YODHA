import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/adminAuth';
import offersData from '@/data/vtu-accepted-offers.json';

export async function GET(req: NextRequest) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return NextResponse.json({
    success: true,
    total: offersData.length,
    mode: 'HYBRID (ONLINE + OFFLINE)',
    duration: '4 Months',
    startMonth: 'January 2027',
    endMonth: 'April 2027',
    type: 'Paid Internship',
    offers: offersData,
  });
}
