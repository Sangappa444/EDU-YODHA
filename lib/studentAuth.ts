import { NextRequest, NextResponse } from 'next/server';
import { SignJWT, jwtVerify } from 'jose';

export const STUDENT_COOKIE_NAME = 'student_token';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'eduyodha-fallback-secret'
);

export interface StudentSessionPayload {
  userId: string;
  email: string;
  name: string;
  picture: string;
  role: 'student';
}

export async function signStudentToken(payload: StudentSessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime('30d')
    .setIssuedAt()
    .sign(JWT_SECRET);
}

export async function verifyStudentRequest(
  req: NextRequest
): Promise<StudentSessionPayload | null> {
  const token = req.cookies.get(STUDENT_COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (typeof payload.email !== 'string' || typeof payload.userId !== 'string') {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      name: typeof payload.name === 'string' ? payload.name : '',
      picture: typeof payload.picture === 'string' ? payload.picture : '',
      role: 'student',
    };
  } catch {
    return null;
  }
}

export function attachStudentCookie(res: NextResponse, token: string): void {
  res.cookies.set(STUDENT_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: '/',
  });
}

export function clearStudentCookie(res: NextResponse): void {
  res.cookies.delete(STUDENT_COOKIE_NAME);
}
