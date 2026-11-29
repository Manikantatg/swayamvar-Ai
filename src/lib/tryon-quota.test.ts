import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ limit: undefined as number | undefined, count: 0, version: 0, exists: false }));
vi.mock("./firestore.server", () => ({
  getDoc: vi.fn(async (collection: string) => collection === "settings"
    ? { tryon_daily_limit: store.limit }
    : store.exists ? { count: store.count, _updateTime: String(store.version) } : null),
  setDocIfUnchanged: vi.fn(async (_collection: string, _id: string, data: { count: number }, version?: string) => {
    if (version !== (store.exists ? String(store.version) : undefined)) throw Object.assign(new Error("conflict"), { status: 409 });
    store.count = data.count;
    store.version++;
    store.exists = true;
  }),
}));
import { readTryOnQuota, releaseTryOn, reserveTryOn } from "./tryon-quota.server";

describe("server-authoritative daily allowance", () => {
  beforeEach(() => { store.limit = undefined; store.count = 0; store.version = 0; store.exists = false; });
  it("defaults to ten and refuses generation eleven", async () => {
    expect(await readTryOnQuota("shopper")).toEqual({ limit: 10, remaining: 10 });
    for (let i = 0; i < 10; i++) expect((await reserveTryOn("shopper")).reserved).toBe(true);
    expect((await reserveTryOn("shopper")).reserved).toBe(false);
  });
  it("applies changed admin settings immediately", async () => {
    store.limit = 2;
    await reserveTryOn("shopper");
    await reserveTryOn("shopper");
    expect((await reserveTryOn("shopper")).reserved).toBe(false);
    store.limit = 10;
    expect(await readTryOnQuota("shopper")).toEqual({ limit: 10, remaining: 8 });
  });
  it("does not let concurrent requests exceed the allowance", async () => {
    store.limit = 1;
    const results = await Promise.all([reserveTryOn("shopper"), reserveTryOn("shopper")]);
    expect(results.filter((r) => r.reserved)).toHaveLength(1);
    expect(store.count).toBe(1);
  });
  it("restores failed generations", async () => {
    const reservation = await reserveTryOn("shopper");
    await releaseTryOn("shopper", reservation.key);
    expect(await readTryOnQuota("shopper")).toEqual({ limit: 10, remaining: 10 });
  });
});