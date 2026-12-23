import { NextResponse } from 'next/server';
import { clearStudentCookie } from '@/lib/studentAuth';

export async function POST() {
  const res = NextResponse.json({ success: true });
  clearStudentCookie(res);
  return res;
}
