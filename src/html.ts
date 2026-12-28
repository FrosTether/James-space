export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function htmlResponse(
  body: string,
  init: ResponseInit & { admin?: boolean } = {},
): Response {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "text/html; charset=utf-8");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "same-origin");
  headers.set(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'self'",
  );
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (init.admin) {
    headers.set("Cache-Control", "no-store");
  }
  return new Response(body, { ...init, headers });
}

export function redirect(location: string, headers?: HeadersInit): Response {
  const next = new Headers(headers);
  next.set("Location", location);
  next.set("Cache-Control", "no-store");
  return new Response(null, { status: 303, headers: next });
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
