import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

const PUBLIC_PATHS = ["/login", "/signup"]
const DEV_MODE = process.env.DEV_MODE === "true"

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow public paths and root
  if (pathname === "/" || PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next()
  }

  // In DEV_MODE, skip auth check
  if (DEV_MODE) {
    return NextResponse.next()
  }

  // Check for token cookie
  const token = request.cookies.get("token")?.value
  if (!token) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.png$).*)"],
}
