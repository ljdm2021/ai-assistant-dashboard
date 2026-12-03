import { NextResponse } from 'next/server';
import NextAuth from 'next-auth';
import { authConfig } from '@/lib/auth.config';

/**
 * 路由保护：未登录访问受保护页面时重定向到 /login。
 * 必须只依赖 edge 兼容的 auth.config（不含 better-sqlite3）。
 */
const { auth } = NextAuth(authConfig);

const PUBLIC_PATHS = ['/login'];

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = Boolean(req.auth);

  const isPublic = PUBLIC_PATHS.some(
    (p) => nextUrl.pathname === p || nextUrl.pathname.startsWith(`${p}/`),
  );
  if (isPublic) return NextResponse.next();

  if (!isLoggedIn) {
    const loginUrl = new URL('/login', nextUrl.origin);
    loginUrl.searchParams.set('callbackUrl', nextUrl.pathname + nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
});

export const config = {
  // 排除 Auth.js 自身路由、静态资源与带扩展名的文件
  matcher: ['/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
