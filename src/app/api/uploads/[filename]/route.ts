import { readFile } from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { requireApiSession } from '@/lib/rbac';
import { getLocalMonitoringUploadDir, SAFE_UPLOAD_FILENAME_RE } from '@/lib/storage';

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  pdf: 'application/pdf',
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const auth = await requireApiSession();
  if (!auth.ok) return auth.response;

  const { filename } = await context.params;
  if (!SAFE_UPLOAD_FILENAME_RE.test(filename)) {
    return NextResponse.json({ error: 'Invalid upload filename.' }, { status: 400 });
  }

  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  const mime = MIME_BY_EXT[ext];
  if (!mime) {
    return NextResponse.json({ error: 'Unsupported media format.' }, { status: 400 });
  }

  const filePath = path.join(getLocalMonitoringUploadDir(), filename);
  try {
    const data = await readFile(filePath);
    const disposition = ext === 'pdf' ? 'attachment' : 'inline';
    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Content-Disposition': `${disposition}; filename="${filename}"`,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': 'sandbox',
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
      return NextResponse.json({ error: 'Attachment file not found.' }, { status: 404 });
    }
    console.error('Upload serve error:', err);
    return NextResponse.json({ error: 'Unable to retrieve attachment.' }, { status: 500 });
  }
}
