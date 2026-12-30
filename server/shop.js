import { validRules, quote } from "../src/markets.js";

const reply = (data, status = 200) => Response.json(data, {
  status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
});
const fail = (error, status = 400) => reply({ error }, status);
const live = env => env.PAYPAL_MODE === "live";
const enabled = env => Boolean(env.PAYPAL_CLIENT_ID && env.PAYPAL_SECRET &&
  ["sandbox", "live"].includes(env.PAYPAL_MODE));

async function readSettings(env, defaults, products) {
  const row = await env.SHOP_DB?.prepare("SELECT rules, revision FROM shop_settings WHERE id = 1").first();
  const rules = row ? JSON.parse(row.rules) : defaults;
  if (!validRules(rules, products)) throw Error("Bad settings");
  return { rules, revision: row?.revision ?? 0, payment: enabled(env) ? env.PAYPAL_MODE : "off",
    storage: env.SHOP_DB ? "database" : "file",
    online: Boolean(env.SHOP_DB && env.SHOP_ADMIN_KEY?.length >= 32) };
}

async function authorized(request, env) {
  if (!env.SHOP_ADMIN_KEY || env.SHOP_ADMIN_KEY.length < 32) return false;
  const digest = value => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const [a, b] = await Promise.all([digest(request.headers.get("Authorization") || ""), digest("Bearer " + env.SHOP_ADMIN_KEY)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

async function paypal(env) {
  const base = live(env) ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
  const auth = await fetch(base + "/v1/oauth2/token", {
    method: "POST", headers: { Authorization: "Basic " + btoa(env.PAYPAL_CLIENT_ID + ":" + env.PAYPAL_SECRET),
      "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials"
  });
  if (!auth.ok) throw Error("PayPal unavailable");
  const { access_token } = await auth.json();
  return async (path, body, requestId) => {
    const response = await fetch(base + "/v2/checkout/orders" + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: "Bearer " + access_token, "Content-Type": "application/json",
        ...(requestId ? { "PayPal-Request-Id": requestId } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    if (!response.ok) throw Error("PayPal unavailable");
    return response.json();
  };
}

const usd = cents => ({ currency_code: "USD", value: (cents / 100).toFixed(2) });
async function checkout(action, body, settings, env, url, products) {
  if (!enabled(env)) return fail("disabled", 403);
  const { country, id, nonce, token, total } = body;
  const product = products.find(p => p.id === id);
  const amount = quote(settings.rules, country, id);
  if (!product || !amount || amount.total !== total || typeof nonce !== "string" || !/^[a-f0-9-]{36}$/.test(nonce)) return fail("restricted", 403);
  const reference = JSON.stringify(["peh", country, id, nonce, amount.price, amount.shipping]);
  if (reference.length > 127) return fail("invalid");
  const call = await paypal(env);
  if (action === "create") {
    const page = url.origin + (body.en ? "/en/shop" : "/cn/shop");
    const order = await call("", {
      intent: "CAPTURE",
      purchase_units: [{
        custom_id: reference, description: product.name,
        amount: { ...usd(amount.total), breakdown: { item_total: usd(amount.price), shipping: usd(amount.shipping) } },
        items: [{ name: product.name, sku: id, quantity: "1", unit_amount: usd(amount.price), category: "PHYSICAL_GOODS" }]
      }],
      payment_source: { paypal: { experience_context: {
        shipping_preference: "GET_FROM_FILE", user_action: "CONTINUE",
        return_url: page + "?payment=review", cancel_url: page + "?payment=cancel"
      } } }
    }, nonce);
    const link = order.links?.find(l => ["payer-action", "approve"].includes(l.rel));
    if (!link || !order.id) return fail("provider", 502);
    const approval = new URL(link.href);
    if (approval.origin !== (live(env) ? "https://www.paypal.com" : "https://www.sandbox.paypal.com")) return fail("provider", 502);
    return reply({ url: approval.href, token: order.id });
  }
  if (typeof token !== "string" || !/^[A-Z0-9]{10,32}$/.test(token)) return fail("invalid");
  const order = await call("/" + token);
  const unit = order.purchase_units?.[0];
  if (order.intent !== "CAPTURE" || order.purchase_units?.length !== 1 || unit.custom_id !== reference ||
      unit.amount?.currency_code !== "USD" || unit.amount?.value !== usd(amount.total).value ||
      unit.shipping?.address?.country_code !== country) return fail("restricted", 403);
  if (order.status !== "APPROVED" && order.status !== "COMPLETED") return fail("notApproved", 409);
  const result = order.status === "COMPLETED" ? order : await call("/" + token + "/capture", {}, "peh-" + token);
  const capture = result.purchase_units?.[0]?.payments?.captures?.[0];
  if (result.status !== "COMPLETED" || capture?.status !== "COMPLETED" ||
      capture.amount?.currency_code !== "USD" || capture.amount?.value !== usd(amount.total).value)
    return fail("pending", 409);
  return reply({ paid: true, receipt: capture.id });
}

export async function handle({ request, env, params }, defaults, products) {
  const url = new URL(request.url);
  const action = params.action;
  try {
    if (action === "markets" && request.method === "GET") return reply(await readSettings(env, defaults, products));
    if (request.method !== "POST" || request.headers.get("Origin") !== url.origin ||
      request.headers.get("Content-Type")?.split(";")[0] !== "application/json") return fail("forbidden", 403);
    if (action === "admin" && !(await authorized(request, env))) return fail("unauthorized", 401);
    if (Number(request.headers.get("Content-Length")) > 32768) return fail("tooLarge", 413);
    const text = await request.text();
    if (text.length > 32768) return fail("tooLarge", 413);
    let body;
    try { body = JSON.parse(text); } catch { return fail("invalid"); }
    if (!body || typeof body !== "object") return fail("invalid");
    const settings = await readSettings(env, defaults, products);
    if (action === "admin") {
      if (!settings.online) return fail("disabled", 503);
      if (body.read) return reply(settings);
      if (!validRules(body.rules, products)) return fail("invalid");
      if (body.revision !== settings.revision) return fail("conflict", 409);
      const result = await env.SHOP_DB.prepare(
        "INSERT INTO shop_settings (id,revision,rules) VALUES(1,1,?) ON CONFLICT(id) DO UPDATE SET revision=revision+1,rules=excluded.rules WHERE revision=?"
      ).bind(JSON.stringify(body.rules), body.revision).run();
      if (!result.meta.changes) return fail("conflict", 409);
      return reply({ ...settings, rules: body.rules, revision: body.revision + 1 });
    }
    if (action === "create" || action === "capture") return await checkout(action, body, settings, env, url, products);
    return fail("notFound", 404);
  } catch { return fail("unavailable", 503); }
}
