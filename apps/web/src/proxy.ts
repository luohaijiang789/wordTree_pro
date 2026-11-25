import { NextResponse, type NextRequest } from "next/server";
import { isUnknownCollectionPath } from "@/lib/collections";

// Reject unknown collection routes before a loading boundary starts streaming.
// Calling notFound() after streaming begins otherwise sends a soft 404 (HTTP 200).
export function proxy(request: NextRequest) {
  if (isUnknownCollectionPath(request.nextUrl.pathname)) {
    return NextResponse.rewrite(new URL("/not-found", request.url), {
      status: 404,
    });
  }
  return NextResponse.next();
}
export const config = { matcher: "/library/:path*" };
