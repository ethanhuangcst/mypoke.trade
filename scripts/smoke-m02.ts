/**
 * M02 smoke: register → me → binder gate → logout (real Postgres + Next server).
 * Prerequisites: `make db-up && npm run db:migrate` and a running Web (`make dev` / `make up`).
 */
export {};

const BASE = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000";

function cookieFrom(res: Response): string {
  const anyHeaders = res.headers as Headers & { getSetCookie?: () => string[] };
  const list = anyHeaders.getSetCookie?.() ?? [];
  if (list.length) {
    return list.map((c) => c.split(";")[0]).join("; ");
  }
  const single = res.headers.get("set-cookie");
  return single ? single.split(";")[0]! : "";
}

async function main() {
  const email = `smoke-m02-${Date.now()}@example.com`;
  const password = "password123";

  const reg = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      displayName: "Smoke M02",
      email,
      password,
      experienceLevel: "novice",
    }),
  });
  if (!reg.ok) {
    throw new Error(`register failed: ${reg.status} ${await reg.text()}`);
  }
  const cookie = cookieFrom(reg);
  if (!cookie.includes("mypoke_session=")) {
    throw new Error("register did not set session cookie");
  }

  const me = await fetch(`${BASE}/api/auth/me`, {
    headers: { Cookie: cookie },
  });
  const meBody = (await me.json()) as { user: { email: string } | null };
  if (!meBody.user || meBody.user.email !== email) {
    throw new Error("me did not return registered user");
  }

  const binder = await fetch(`${BASE}/zh-CN/binder`, {
    headers: { Cookie: cookie },
    redirect: "manual",
  });
  if (binder.status >= 300 && binder.status < 400) {
    throw new Error(`signed-in binder unexpectedly redirected: ${binder.status}`);
  }
  if (!binder.ok) {
    throw new Error(`binder failed: ${binder.status}`);
  }
  const binderHtml = await binder.text();
  if (binderHtml.includes("login-form") || binderHtml.includes("login-page")) {
    throw new Error("signed-in user hit login for binder");
  }

  const logout = await fetch(`${BASE}/api/auth/logout`, {
    method: "POST",
    headers: { Cookie: cookie },
  });
  if (!logout.ok) throw new Error(`logout failed: ${logout.status}`);

  const guestBinder = await fetch(`${BASE}/zh-CN/binder`, {
    redirect: "manual",
  });
  if (
    !(
      guestBinder.status === 307 ||
      guestBinder.status === 302 ||
      guestBinder.status === 303
    )
  ) {
    throw new Error(`guest binder should redirect, got ${guestBinder.status}`);
  }
  const loc = guestBinder.headers.get("location") ?? "";
  if (!loc.includes("/login")) {
    throw new Error(`guest binder redirect missing login: ${loc}`);
  }
  if (!loc.includes("next=")) {
    throw new Error(`guest binder redirect missing next: ${loc}`);
  }

  console.log("smoke:m02 OK", {
    email,
    binderStatus: binder.status,
    guestRedirect: loc,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
