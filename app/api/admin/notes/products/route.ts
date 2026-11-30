/**
 * Admin API: Notes Products
 * GET    /api/admin/notes/products         → list all products
 * POST   /api/admin/notes/products         → create product
 * PATCH  /api/admin/notes/products         → update product
 * DELETE /api/admin/notes/products?id=xxx  → delete product
 *
 * Protected by admin JWT cookie (same as existing dashboard).
 */
import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { connectDB } from '@/lib/db';
import NotesProduct from '@/lib/models/NotesProduct';

async function isAdmin(req: NextRequest): Promise<boolean> {
  try {
    const token = req.cookies.get('admin_token')?.value;
    if (!token) return false;
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'eduyodha-fallback-secret');
    await jwtVerify(token, secret);
    return true;
  } catch {
    return false;
  }
}

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
}

/** Strip full Drive URL to just the folder ID, in case user pastes the full URL */
function sanitizeFolderId(input: string): string {
  const match = input.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : input.trim();
}

export async function GET(req: NextRequest) {
  if (!(await isAdmin(req))) return unauthorized();
  await connectDB();
  const products = await NotesProduct.find().sort({ createdAt: -1 }).lean();
  return NextResponse.json({ success: true, products });
}

export async function POST(req: NextRequest) {
  if (!(await isAdmin(req))) return unauthorized();
  await connectDB();
  const body = await req.json() as {
    name: string; description?: string; price: number; googleDriveFolderId: string; isActive?: boolean; category?: string;
  };
  body.googleDriveFolderId = sanitizeFolderId(body.googleDriveFolderId);
  const product = await NotesProduct.create(body);
  return NextResponse.json({ success: true, product });
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdmin(req))) return unauthorized();
  await connectDB();
  const body = await req.json() as { id: string; [key: string]: unknown };
  const { id, ...updates } = body;
  if (typeof updates.googleDriveFolderId === 'string') {
    updates.googleDriveFolderId = sanitizeFolderId(updates.googleDriveFolderId);
  }
  const product = await NotesProduct.findByIdAndUpdate(id, updates, { new: true });
  return NextResponse.json({ success: true, product });
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdmin(req))) return unauthorized();
  await connectDB();
  const id = req.nextUrl.searchParams.get('id');
  await NotesProduct.findByIdAndDelete(id);
  return NextResponse.json({ success: true });
}
