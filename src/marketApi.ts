import defaults from "../shop-markets.json";
export type Rules = { direct: Record<string,number>; prices: Record<string,number> };
export type Settings = { rules: Rules; revision: number; payment: "off" | "sandbox" | "live"; online: boolean; storage?: "database" | "file" };
export const fallback: Settings = { rules: defaults, revision: 0, payment: "off", online: false };

export async function api(action: string, data?: object, key?: string) {
  const res = await fetch("/api/shop/" + action, {
    method: data ? "POST" : "GET", cache: "no-store", redirect: "error",
    headers: { "Content-Type": "application/json", ...(key ? { Authorization: "Bearer " + key } : {}) },
    body: data ? JSON.stringify(data) : undefined, signal: AbortSignal.timeout(20000)
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "unavailable");
  return result;
}
