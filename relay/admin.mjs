import dashboard from "./dashboard.html";

export async function admin(request, env) {
  const headers = new Headers({
    "Cache-Control":"private, no-store",
    "X-Robots-Tag":"noindex, nofollow",
    "Referrer-Policy":"no-referrer",
    "X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
  });
  const url = new URL(request.url);
  if (!env.ADMIN_PASSWORD || !/^[!-~]{24,128}$/.test(env.ADMIN_PASSWORD) ||
      (url.protocol !== "https:" && !["localhost","127.0.0.1","[::1]"].includes(url.hostname))) {
    return new Response("Dashboard disabled", {status:503, headers});
  }
  // Challenge under /admin/ so browser credentials stay scoped to that path.
  if (url.pathname === "/admin") return Response.redirect(new URL("/admin/", url), 302);
  const digest = value => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const expected = "Basic " + btoa("admin:" + env.ADMIN_PASSWORD);
  if (!crypto.subtle.timingSafeEqual(await digest(expected), await digest(request.headers.get("authorization") || ""))) {
    headers.set("WWW-Authenticate", 'Basic realm="Strangerly admin"');
    return new Response("Sign in required", {status:401, headers});
  }
  if (url.pathname === "/admin/data") {
    const result = await env.ACTIVITY.getByName("live").fetch(new Request(url));
    headers.set("Content-Type","application/json");
    return new Response(result.body, { status:result.status, headers });
  }
  if (!["/admin","/admin/"].includes(url.pathname)) return new Response(null, {status:404, headers});
  headers.set("Content-Type","text/html; charset=utf-8");
  return new Response(dashboard, {headers});
}
