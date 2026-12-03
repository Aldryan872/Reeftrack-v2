import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth';

const ROLE_ROUTE_PREFIX: Record<string, string> = {
  FACULTY_RESEARCHER: '/faculty',
  STUDENT_TECHNICIAN: '/technician',
  BFAR_LGU_OFFICIAL: '/bfar',
};

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isFacultyRoute = pathname.startsWith('/faculty');
  const isTechRoute = pathname.startsWith('/technician');
  const isBfarRoute = pathname.startsWith('/bfar');

  if (!isFacultyRoute && !isTechRoute && !isBfarRoute) {
    return NextResponse.next();
  }

  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  const session = await verifySessionToken(token);
  if (!session) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('next', pathname);
    const res = NextResponse.redirect(loginUrl);
    res.cookies.delete(SESSION_COOKIE_NAME);
    return res;
  }

  const expectedPrefix = ROLE_ROUTE_PREFIX[session.role];
  if (expectedPrefix && !pathname.startsWith(expectedPrefix)) {
    return NextResponse.redirect(new URL(expectedPrefix, req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/faculty/:path*', '/technician/:path*', '/bfar/:path*'],
};
