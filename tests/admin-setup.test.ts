import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { GET, POST } from "@/app/api/admin/auth/setup/route";
import { getRepository, setRepositoryForTests } from "@/lib/db/repository";
import { createMemoryRepository } from "@/lib/db/memory-store";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/security/session";
import { verifyPassword } from "@/lib/security/password";

function makeEmptyMemoryRepo(base: Awaited<ReturnType<typeof createMemoryRepository>>) {
  let admins: Awaited<ReturnType<typeof base.listAdminUsers>> = [];
  let cats: Awaited<ReturnType<typeof base.listCategories>> = [];
  return {
    ...base,
    listAdminUsers: async () => [...admins],
    upsertAdminUser: async (doc: (typeof admins)[number]) => {
      admins = [...admins.filter((a) => a._id !== doc._id), doc];
      return doc;
    },
    findAdminByEmail: async (email: string) =>
      admins.find((a) => a.email.toLowerCase() === email.toLowerCase()) ?? null,
    findAdminById: async (id: string) => admins.find((a) => a._id === id) ?? null,
    listCategories: async () => [...cats],
    upsertCategory: async (doc: (typeof cats)[number]) => {
      cats = [...cats.filter((c) => c._id !== doc._id), doc];
      return doc;
    },
  };
}

function makeSetupRequest(body: Record<string, unknown>, ip: string) {
  return new Request("http://localhost:3000/api/admin/auth/setup", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("First-time admin owner setup endpoint", () => {
  const originalSetupCode = process.env.ADMIN_SETUP_CODE;

  beforeEach(async () => {
    delete process.env.ADMIN_SETUP_CODE;
    process.env.FORCE_MEMORY_DB = "1";
    const base = await createMemoryRepository({ persist: false, includeSampleOrders: false });
    await base.resetAllDataForTests?.();
    setRepositoryForTests(makeEmptyMemoryRepo(base));
  });

  afterEach(() => {
    setRepositoryForTests(null);
    if (originalSetupCode === undefined) {
      delete process.env.ADMIN_SETUP_CODE;
    } else {
      process.env.ADMIN_SETUP_CODE = originalSetupCode;
    }
  });

  it("reports needsSetup=true on an empty DB and false when an admin already exists", async () => {
    const emptyRes = await GET();
    expect(emptyRes.status).toBe(200);
    expect(await emptyRes.json()).toEqual({
      needsSetup: true,
      requiresSetupCode: false,
      isDemoMode: true,
    });

    const demoBase = await createMemoryRepository({ persist: false, includeSampleOrders: true });
    setRepositoryForTests(demoBase);
    const seededRes = await GET();
    expect(seededRes.status).toBe(200);
    expect(await seededRes.json()).toEqual({
      needsSetup: false,
      requiresSetupCode: false,
      isDemoMode: true,
    });
  });

  it("rejects weak passwords before creating an owner account", async () => {
    const res = await POST(
      makeSetupRequest(
        { name: "Arsh", email: "arsh@sogno.in", password: "weak" },
        "198.51.100.1"
      )
    );
    expect(res.status).toBe(400);
    const repo = await getRepository();
    expect(await repo.listAdminUsers()).toHaveLength(0);
  });

  it("creates the owner account once, seeds catalog without demo orders, sets session cookie, and locks subsequent calls", async () => {
    const res = await POST(
      makeSetupRequest(
        {
          name: "Arsh Kumar",
          email: "Arsh@Example.com",
          password: "MyStrongPassword1",
        },
        "198.51.100.2"
      )
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.user.email).toBe("arsh@example.com");
    expect(body.user.role).toBe("owner");

    const cookie = res.cookies.get(SESSION_COOKIE_NAME);
    expect(cookie?.value).toBeTruthy();
    expect(cookie?.httpOnly).toBe(true);
    const decoded = verifySessionToken(cookie?.value);
    expect(decoded?.sub).toBe("adm_owner");
    expect(decoded?.role).toBe("owner");

    const repo = await getRepository();
    const admins = await repo.listAdminUsers();
    expect(admins).toHaveLength(1);
    expect(admins[0].email).toBe("arsh@example.com");
    expect(verifyPassword("MyStrongPassword1", admins[0].passwordHash)).toBe(true);
    expect((await repo.listCategories()).length).toBeGreaterThan(0);
    expect((await repo.listOrders()).length).toBe(0);
    expect((await repo.listAuditLogs()).some((l) => l.action === "auth.initial_owner_setup")).toBe(
      true
    );

    const statusAfter = await (await GET()).json();
    expect(statusAfter.needsSetup).toBe(false);

    const second = await POST(
      makeSetupRequest(
        {
          name: "Attacker",
          email: "evil@example.com",
          password: "EvilPassword123",
        },
        "198.51.100.3"
      )
    );
    expect(second.status).toBe(403);
  });

  it("enforces optional ADMIN_SETUP_CODE when configured", async () => {
    process.env.ADMIN_SETUP_CODE = "SOGNO-INIT-99";

    const status = await (await GET()).json();
    expect(status).toEqual({
      needsSetup: true,
      requiresSetupCode: true,
      isDemoMode: true,
    });

    const wrong = await POST(
      makeSetupRequest(
        {
          name: "Arsh",
          email: "owner@example.com",
          password: "MyStrongPassword1",
          setupCode: "wrong-code",
        },
        "198.51.100.4"
      )
    );
    expect(wrong.status).toBe(403);

    const ok = await POST(
      makeSetupRequest(
        {
          name: "Arsh",
          email: "owner@example.com",
          password: "MyStrongPassword1",
          setupCode: "SOGNO-INIT-99",
        },
        "198.51.100.5"
      )
    );
    expect(ok.status).toBe(200);
  });
});
