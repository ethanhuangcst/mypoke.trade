/**
 * M04 smoke: register → create wanted → duplicate 409 → list want.
 * Prerequisites: migrated DB + running Web.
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
  const email = `smoke-m04-${Date.now()}@example.com`;
  const password = "password123";

  const reg = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      displayName: "Smoke M04",
      email,
      password,
      experienceLevel: "novice",
    }),
  });
  if (!reg.ok) {
    throw new Error(`register failed: ${reg.status} ${await reg.text()}`);
  }
  const cookie = cookieFrom(reg);

  const create = await fetch(`${BASE}/api/me/copies`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
    },
    body: JSON.stringify({
      tcgdexCardId: "base1-4",
      status: "wanted",
    }),
  });
  if (create.status !== 201) {
    throw new Error(`create want failed: ${create.status} ${await create.text()}`);
  }
  const created = (await create.json()) as { copy: { id: string; status: string } };
  if (created.copy.status !== "wanted") {
    throw new Error("unexpected status");
  }

  const dup = await fetch(`${BASE}/api/me/copies`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
    },
    body: JSON.stringify({
      tcgdexCardId: "base1-4",
      status: "wanted",
    }),
  });
  if (dup.status !== 409) {
    throw new Error(`duplicate should be 409, got ${dup.status}`);
  }

  const list = await fetch(`${BASE}/api/me/copies?status=wanted`, {
    headers: { Cookie: cookie },
  });
  if (!list.ok) {
    throw new Error(`list want failed: ${list.status}`);
  }
  const body = (await list.json()) as { items: Array<{ id: string }> };
  if (!body.items.some((i) => i.id === created.copy.id)) {
    throw new Error("wanted copy missing from list");
  }

  const wantPage = await fetch(`${BASE}/zh-CN/want`, {
    headers: { Cookie: cookie },
    redirect: "manual",
  });
  if (!wantPage.ok) {
    throw new Error(`want page failed: ${wantPage.status}`);
  }

  console.log("smoke:m04 OK", {
    email,
    copyId: created.copy.id,
    listCount: body.items.length,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
