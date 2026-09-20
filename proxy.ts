import { updateSession } from "@/lib/supabase/proxy";
import { type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - images - .svg, .png, .jpg, .jpeg, .gif, .webp
     * - admin (Payload admin panel, has its own auth)
     * - api (Payload REST/GraphQL API, has its own auth)
     * - products (public storefront product pages — no auth required)
     * - checkout (Stripe success page — public, no auth required)
     * - shop, about (public storefront pages — no auth required)
     * Feel free to modify this pattern to include more paths.
     */
    "/((?!_next/static|_next/image|favicon.ico|admin|api|products|checkout|shop|about|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
