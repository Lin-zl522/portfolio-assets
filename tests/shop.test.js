import assert from "node:assert/strict";
import { test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { timingSafeEqual } from "node:crypto";
import { handle } from "../server/shop.js";
import defaults from "../shop-markets.json" with { type: "json" };
import products from "../shop-products.json" with { type: "json" };
import { codes, searchRegions, quote, validRules } from "../src/markets.js";

const rules = { direct: { JP: 1250, US: 0 }, prices: { bus: 8000 } };
const origin = "https://example.org";
const key = crypto.randomUUID();
crypto.subtle.timingSafeEqual ??= (a,b) => timingSafeEqual(new Uint8Array(a), new Uint8Array(b));
function fixture() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../migrations/0001_shop.sql", import.meta.url), "utf8"));
  const env = { SHOP_ADMIN_KEY: key, SHOP_DB: { prepare(sql) {
    const stmt = db.prepare(sql);
    return { first: () => stmt.get(), bind: (...args) => ({ run: () => ({ meta: stmt.run(...args) }) }) };
  } } };
  async function call(action, body, password = "", source = origin) {
    const request = new Request(origin + "/api/shop/" + action, {
      method: body ? "POST" : "GET",
      headers: { Origin: source, Authorization: "Bearer " + password, "Content-Type": "application/json" },
      body: body && JSON.stringify(body)
    });
    return handle({ request, env, params: { action } }, defaults, products);
  }
  return { env, call };
}

test("countries, bilingual search, defaults, free shipping and price bounds", () => {
  assert.equal(new Set(codes).size, 249);
  for (const q of ["JP","日本","japan"]) assert.equal(searchRegions(q)[0].code, "JP");
  assert.equal(quote(rules, "DE", "bus"), null);
  assert.equal(quote(rules, "US", "exs"), null);
  assert.equal(quote(rules, "US", "bus").total, 8000);
  assert.equal(validRules({ direct: { ZZ: 0 }, prices: {} }, []), false);
  assert.equal(validRules({ direct: { US: -1 }, prices: {} }, []), false);
});

test("database status before first save and admin key requirements", async () => {
  const {env, call} = fixture();
  const current = await (await call("markets")).json();
  assert.equal(current.storage, "database");
  assert.equal(current.online, true);
  assert.equal(current.revision, 0);
  assert.equal((await call("admin", {read:true}, key)).status, 200);
  env.SHOP_ADMIN_KEY = "x".repeat(31);
  assert.equal((await (await call("markets")).json()).online, false);
  assert.equal((await call("admin", {read:true}, env.SHOP_ADMIN_KEY)).status, 401);
  delete env.SHOP_DB;
  assert.equal((await (await call("markets")).json()).storage, "file");
});

test("protected writes, persisted settings and stale edits", async () => {
  const {call} = fixture();
  const edit = {rules, revision: 0};
  assert.equal((await call("admin", edit)).status, 401);
  assert.equal((await call("admin", edit, key, "https://evil.example")).status, 403);
  assert.equal((await call("admin", edit, key)).status, 200);
  assert.equal((await call("admin", edit, key)).status, 409);
  assert.equal((await call("admin", {...edit, revision: 1}, key)).status, 200);
  const current = await (await call("markets")).json();
  assert.equal(current.revision, 2);
  assert.deepEqual(current.rules, rules);
  assert.equal(current.payment, "off");
  assert.equal((await call("create", {})).status, 403);
});

test("no capture for restricted destination, forged totals, changed rules or wrong address", async t => {
  const {env, call} = fixture();
  Object.assign(env, {PAYPAL_MODE:"sandbox", PAYPAL_CLIENT_ID:"test", PAYPAL_SECRET:"test"});
  await call("admin", { rules, revision: 0 }, key);
  const token = "MOCK123456789";
  const input = { id:"bus", country:"JP", total:9250, nonce:crypto.randomUUID(), token };
  let order, captures = 0, country = "GB";
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.ok(url.startsWith("https://api-m.sandbox.paypal.com/"));
    if (url.endsWith("/token")) return Response.json({ access_token:"fixture" });
    if (url.endsWith("/orders")) {
      order = JSON.parse(opts.body);
      order.status = "APPROVED";
      return Response.json({id:token,links:[{rel:"payer-action",href:"https://www.sandbox.paypal.com/checkoutnow"}]});
    }
    order.purchase_units[0].shipping = {address:{country_code:country}};
    if (url.endsWith("/capture")) {
      captures++;
      order.status = "COMPLETED";
      order.purchase_units[0].payments = {captures:[{id:"test",status:"COMPLETED",amount:{currency_code:"USD",value:"92.50"}}]};
    }
    return Response.json(order);
  });
  assert.equal((await call("create", {...input, total:1})).status,403);
  assert.equal((await call("create", {...input, country:"DE"})).status,403);
  assert.equal((await call("create", input)).status,200);
  assert.equal((await call("capture", input)).status,403);
  country = "JP";
  await call("admin", { rules:{...rules,direct:{}},revision:1 }, key);
  assert.equal((await call("capture", input)).status,403);
  assert.equal(captures,0);
  await call("admin", { rules,revision:2 }, key);
  for (let i=0;i<2;i++) assert.equal((await (await call("capture",input)).json()).paid,true);
  assert.equal(captures,1);
});
