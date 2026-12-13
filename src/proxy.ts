import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/* Runs only for the CMS, the customer area and their APIs: refreshes the Supabase session cookie
   and sends signed-out visitors to the right sign-in page. Public pages never pass through here. */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: list => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;

  if (!user && path.startsWith("/admin")) {
    const to = request.nextUrl.clone();
    to.pathname = "/login";
    to.search = path === "/admin" ? "" : `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(to);
  }
  if (!user && path.startsWith("/account")) {
    const to = request.nextUrl.clone();
    to.pathname = "/signin";
    to.search = path === "/account" ? "" : `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(to);
  }
  if (!user && (path.startsWith("/api/admin") || path.startsWith("/api/account"))) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }
  if (user && (path === "/login" || path === "/signin" || path === "/signup")) {
    const to = request.nextUrl.clone();
    to.pathname = path === "/login" ? "/admin" : "/account"; to.search = "";
    return NextResponse.redirect(to);
  }
  return response;
}

export const config = { matcher: ["/admin/:path*", "/login", "/api/admin/:path*", "/account/:path*", "/signin", "/signup", "/api/account/:path*"] };
