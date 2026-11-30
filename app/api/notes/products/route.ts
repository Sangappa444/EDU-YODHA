/**
 * POST /api/notes/products
 * Returns all active notes products (public — price shown to student).
 */
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import NotesProduct from '@/lib/models/NotesProduct';

export async function GET() {
  await connectDB();
  const products = await NotesProduct.find({ isActive: true })
    .select('name description price category createdAt')
    .sort({ createdAt: -1 })
    .lean();
  return NextResponse.json({ success: true, products });
}
