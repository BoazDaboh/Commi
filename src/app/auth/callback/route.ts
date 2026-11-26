import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeReturnPath } from "@/lib/return-path";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeReturnPath(request.nextUrl.searchParams.get("next"));
  const client = await createClient();
  if (code && client) { const { error } = await client.auth.exchangeCodeForSession(code); if (!error) return NextResponse.redirect(new URL(next, request.url)); }
  const destination = next === "/admin" || next.startsWith("/reset-password?audience=admin") ? "/admin-login?error=confirmation" : "/login?error=confirmation";
  return NextResponse.redirect(new URL(destination, request.url));
}
