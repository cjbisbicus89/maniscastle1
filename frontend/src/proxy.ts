import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Proxy simple sin Clerk
// La protección de rutas se maneja con AuthGuard en el frontend
export default function proxy(request: NextRequest) {
  // Permitir todas las rutas
  // AuthGuard se encarga de proteger /dashboard
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    // Always run for API routes
    '/(api|trpc)(.*)'
  ]
};
