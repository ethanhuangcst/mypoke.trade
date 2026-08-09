/**
 * M03 smoke: register → create owned copy → list binder copies.
 * Prerequisites: migrated DB + running Web (`make up` / `make dev`).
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
  const email = `smoke-m03-${Date.now()}@example.com`;
  const password = "password123";

  const reg = await fetch(`${BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      displayName: "Smoke M03",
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
      status: "owned",
      conditionCode: "NM",
    }),
  });
  if (create.status !== 201) {
    throw new Error(`create copy failed: ${create.status} ${await create.text()}`);
  }
  const created = (await create.json()) as {
    copy: { id: string; conditionCode: string };
  };
  if (created.copy.conditionCode !== "NM") {
    throw new Error("create copy returned unexpected condition");
  }

  const list = await fetch(`${BASE}/api/me/copies?status=owned`, {
    headers: { Cookie: cookie },
  });
  if (!list.ok) {
    throw new Error(`list copies failed: ${list.status} ${await list.text()}`);
  }
  const body = (await list.json()) as {
    items: Array<{ id: string }>;
    officialTotalUsd: number;
  };
  if (!body.items.some((i) => i.id === created.copy.id)) {
    throw new Error("created copy missing from list");
  }

  const ownPage = await fetch(`${BASE}/zh-CN/cards/base1-4/own`, {
    headers: { Cookie: cookie },
    redirect: "manual",
  });
  if (ownPage.status >= 300 && ownPage.status < 400) {
    throw new Error(`signed-in own page redirected: ${ownPage.status}`);
  }
  if (!ownPage.ok) {
    throw new Error(`own page failed: ${ownPage.status}`);
  }

  const binder = await fetch(`${BASE}/zh-CN/binder`, {
    headers: { Cookie: cookie },
    redirect: "manual",
  });
  if (!binder.ok) {
    throw new Error(`binder failed: ${binder.status}`);
  }

  console.log("smoke:m03 OK", {
    email,
    copyId: created.copy.id,
    listCount: body.items.length,
    officialTotalUsd: body.officialTotalUsd,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
