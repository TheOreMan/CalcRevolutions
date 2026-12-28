import { describe, expect, it, vi } from "vitest";
import { nextConnectivity, pingSupabase } from "../connectivity";

describe("nextConnectivity", () => {
  it("starts checking, then online without triggering sync", () => {
    expect(nextConnectivity("checking", true)).toEqual({ state: "online", cameOnline: false });
  });

  it("checking -> offline when unreachable (refresh while offline)", () => {
    expect(nextConnectivity("checking", false)).toEqual({ state: "offline", cameOnline: false });
  });

  it("online -> offline when ping starts failing", () => {
    expect(nextConnectivity("online", false)).toEqual({ state: "offline", cameOnline: false });
  });

  it("offline -> online triggers exactly one sync", () => {
    expect(nextConnectivity("offline", true)).toEqual({ state: "online", cameOnline: true });
    expect(nextConnectivity("online", true)).toEqual({ state: "online", cameOnline: false });
  });
});

describe("pingSupabase", () => {
  it("reachable when server answers", async () => {
    const fetchFn = vi.fn(async () => new Response("[]", { status: 200 }));
    await expect(pingSupabase("https://x.supabase.co", "anon", 4000, fetchFn as never)).resolves.toBe(true);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/rest/v1/app_health");
    expect(init.cache).toBe("no-store");
  });

  it("offline on network error", async () => {
    const fetchFn = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
    await expect(pingSupabase("https://x.supabase.co", "anon", 4000, fetchFn as never)).resolves.toBe(false);
  });

  it("offline on 503 (project unavailable)", async () => {
    const fetchFn = vi.fn(async () => new Response("", { status: 503 }));
    await expect(pingSupabase("https://x.supabase.co", "anon", 4000, fetchFn as never)).resolves.toBe(false);
  });

  it("offline when ping times out", async () => {
    const fetchFn = vi.fn((_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      }));
    await expect(pingSupabase("https://x.supabase.co", "anon", 10, fetchFn as never)).resolves.toBe(false);
  });
});
