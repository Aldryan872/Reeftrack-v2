import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const batchCount = await prisma.batch.count();
    return NextResponse.json({
      status: 'ok',
      service: 'ReefTrack V2 API',
      database: 'connected',
      batchCount,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { status: 'error', database: 'disconnected' },
      { status: 500 }
    );
  }
}
