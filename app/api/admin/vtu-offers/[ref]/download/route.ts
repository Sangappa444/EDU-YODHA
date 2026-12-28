import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import { readFile } from 'fs/promises';
import { verifyAdminRequest } from '@/lib/adminAuth';
import offersData from '@/data/vtu-accepted-offers.json';

interface VtuOfferRecord {
  index: number;
  offer_ref: string;
  full_name: string;
  domain: string;
  email: string;
  college: string;
  location: string;
  pdf_name: string;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ ref: string }> }
) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { ref } = await context.params;
  // URL param uses dashes instead of slashes (e.g. EY-INT-2027-001)
  const normalizedRef = ref.replace(/-/g, '/').trim();
  const record = (offersData as VtuOfferRecord[]).find(
    (item) => item.offer_ref === normalizedRef
  );

  if (!record || !record.pdf_name) {
    return NextResponse.json({ error: 'Offer letter not found' }, { status: 404 });
  }

  // Strictly resolve against private folder using basename to prevent path traversal
  const safeFile = path.basename(record.pdf_name);
  const filePath = path.join(process.cwd(), 'private', 'vtu-offer-letters', safeFile);

  try {
    const fileBuffer = await readFile(filePath);
    const isPreview = req.nextUrl.searchParams.get('preview') === '1';

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `${isPreview ? 'inline' : 'attachment'}; filename="${safeFile}"`,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  } catch (err) {
    console.error('[vtu-offers download error]', err);
    return NextResponse.json({ error: 'PDF file unavailable' }, { status: 404 });
  }
}
