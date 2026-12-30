import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "./env";

const PUBLIC_EXACT_PATHS = new Set(["/", "/login", "/register", "/forgot-password", "/reset-password", "/payment-demo", "/privacy", "/terms", "/resources", "/events", "/help"]);
const PUBLIC_PREFIXES = ["/auth/callback", "/courses", "/projects", "/recruitment"];
const ADMIN_PREFIX = "/admin";

function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT_PATHS.has(pathname)) {
    return true;
  }
  return PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function updateSessionProxy(request: NextRequest) {
  // SePay callbacks authenticate in their own route handlers, without a browser session.
  if (["/api/sepay/webhook", "/api/sepay/sandbox/ipn"].includes(request.nextUrl.pathname)) return NextResponse.next();
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const env = getSupabasePublicEnv();
  const pathname = request.nextUrl.pathname;

  if (!env) {
    // When Supabase env is not configured locally, allow public browsing & explicitly block auth-required routes to /login
    if (!isPublicPath(pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("next", pathname);
      loginUrl.searchParams.set("reason", "unconfigured");
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  // Fast path: if no Supabase auth cookie exists, avoid an unnecessary Auth network round-trip
  const hasAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("-auth-token"));

  if (!hasAuthCookie) {
    if (!isPublicPath(pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Always verify user via getUser() rather than trusting unverified cookie session data
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isPublicPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && (pathname === "/login" || pathname === "/register")) {
    const { data: profile } = await supabase
      .from("profiles").select("account_status").eq("id", user.id).maybeSingle();
    if (!profile || profile.account_status !== "active") {
      if (pathname === "/login") return response;
      const loginUrl = new URL("/login?reason=suspended", request.url);
      return NextResponse.redirect(loginUrl);
    }
    const dashUrl = request.nextUrl.clone();
    dashUrl.pathname = "/dashboard";
    dashUrl.search = "";
    return NextResponse.redirect(dashUrl);
  }

  if (user && (pathname === ADMIN_PREFIX || pathname.startsWith(`${ADMIN_PREFIX}/`))) {
    const { data: roleRow } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (roleRow?.role !== "admin") {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = "/dashboard";
      dashUrl.searchParams.set("error", "forbidden");
      return NextResponse.redirect(dashUrl);
    }
  }

  return response;
}
