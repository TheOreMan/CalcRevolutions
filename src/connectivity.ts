// Active connectivity check.
//
// navigator.onLine only reports whether the device has a network
// interface up — with Wi-Fi connected but no internet (or internet
// switched off upstream) it stays true, so the badge lied "online"
// until a sync attempt failed. Instead we ping Supabase: a tiny
// app_health read (anon-selectable by RLS) with a short timeout.
// Any HTTP response means the server is reachable; a network error
// or timeout means offline.

export type Connectivity = "checking" | "online" | "offline";

export interface ConnectivityTransition {
  state: Connectivity;
  /** True only on offline -> online, when a sync should be triggered. */
  cameOnline: boolean;
}

export function nextConnectivity(
  prev: Connectivity,
  reachable: boolean,
): ConnectivityTransition {
  const state: Connectivity = reachable ? "online" : "offline";
  return { state, cameOnline: prev === "offline" && state === "online" };
}

export async function pingSupabase(
  url: string,
  anonKey: string,
  timeoutMs = 4000,
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(
      `${url}/rest/v1/app_health?select=id&limit=1&_=${Date.now()}`,
      {
        method: "GET",
        cache: "no-store",
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        signal: controller.signal,
      },
    );
    // Any answer from the server (even an auth/RLS refusal) proves
    // reachability; 503 means the project itself is unavailable.
    return res.status !== 503;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
