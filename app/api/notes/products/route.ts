/**
 * GET /api/notes/products
 * Returns all active notes products (public — price shown to student).
 * Cached at Vercel Edge CDN for 60s to handle 10k+ daily exam-time visitors without hitting MongoDB on every request.
 */
import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import NotesProduct from '@/lib/models/NotesProduct';

export async function GET() {
  await connectDB();
  const products = await NotesProduct.find({ isActive: true })
    .select('name description price category scheme semester imageUrl features createdAt')
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json(
    { success: true, products },
    {
      headers: {
        'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
      },
    }
  );
}
