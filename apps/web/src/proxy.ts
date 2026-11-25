import { NextResponse, type NextRequest } from "next/server";
import { isUnknownCollectionPath } from "@/lib/collections";

// Reject unknown collection routes before a loading boundary starts streaming.
// Calling notFound() after streaming begins otherwise sends a soft 404 (HTTP 200).
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/explore/")) {
    const parts = request.nextUrl.pathname.split("/").filter(Boolean);
    if (
      parts.length !== 3 ||
      !["ielts", "toefl", "cs"].includes(parts[1]) ||
      !/^[a-z0-9-]{1,100}$/.test(parts[2])
    )
      return NextResponse.rewrite(new URL("/not-found", request.url), {
        status: 404,
      });
    try {
      const response = await fetch(
        `${process.env.INTERNAL_API_URL || "http://127.0.0.1:8100"}/api/v1/learning/lessons/${parts[1]}/${parts[2]}`,
        { cache: "no-store", signal: AbortSignal.timeout(5000) },
      );
      if (response.status === 404)
        return NextResponse.rewrite(new URL("/not-found", request.url), {
          status: 404,
        });
    } catch {
      /* The page's error boundary handles a temporary service outage. */
    }
  }
  if (isUnknownCollectionPath(request.nextUrl.pathname)) {
    return NextResponse.rewrite(new URL("/not-found", request.url), {
      status: 404,
    });
  }
  return NextResponse.next();
}
export const config = { matcher: ["/library/:path*", "/explore/:path*"] };
