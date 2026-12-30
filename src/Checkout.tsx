import React, { useState } from "react";
import { api } from "./marketApi";
import { money, regions } from "./markets";
import products from "../shop-products.json";

const pendingKey = "peh-checkout";
type Pending = { country: string; id: string; total: number; token: string; nonce: string };

export function Buy({ country, id, amount, en, sandbox }: {
  country: string; id: string; amount: { price: number; shipping: number; total: number }; en: boolean; sandbox: boolean
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function start() {
    setBusy(true);
    setError(false);
    try {
      const order = { country, id, total: amount.total, nonce: crypto.randomUUID() };
      const result = await api("create", { ...order, en });
      sessionStorage.setItem(pendingKey, JSON.stringify({ ...order, token: result.token }));
      location.assign(result.url);
    } catch { setError(true); setBusy(false); }
  }
  return <div>
    <p>{en ? "One item" : "商品一件"} · {money(amount.price)}<br/>
      {en ? "Shipping" : "运费"} · {money(amount.shipping)}<br/>
      {en ? "Import charges may apply on delivery." : "收件时可能另收进口税费。"}</p>
    <button className="peh-primary" disabled={busy} onClick={start}>
      {sandbox ? (en ? "Test only · " : "仅测试 · ") : ""}
      {busy ? "…" : (en ? "Buy with PayPal" : "直接购买 · PayPal")} · {money(amount.total)}
    </button>
    {error && <p role="alert">{en ? "Checkout unavailable. Refresh or send an inquiry." : "暂时无法结算，请刷新或改用询价。"}</p>}
  </div>;
}

export function Review({ en }: { en: boolean }) {
  const t = (zh: string, english: string) => en ? english : zh;
  const params = new URLSearchParams(location.search);
  const [status, setStatus] = useState("");
  const [receipt, setReceipt] = useState("");
  const [pending] = useState<Pending | null>(() => {
    try { return JSON.parse(sessionStorage.getItem(pendingKey) || "null"); } catch { return null; }
  });
  if (!params.has("payment")) return null;
  const item = products.find(p => p.id === pending?.id);
  const name = regions.find(r => r.code === pending?.country)?.[en ? "en" : "zh"];
  async function confirm() {
    setStatus("busy");
    try {
      const result = await api("capture", pending!);
      if (!result.paid) throw Error("pending");
      setReceipt(result.receipt);
      setStatus("paid");
      sessionStorage.removeItem(pendingKey);
    } catch (e) {
      setStatus((e as Error).message === "restricted" ? "restricted" : "pending");
    }
  }
  return <section className="peh-review" aria-live="polite">
    {params.get("payment") === "cancel" ? t("已取消结算。", "Checkout cancelled.") :
      !pending || !item || pending.token !== params.get("token") ? t("无法匹配本次结算，请查看 PayPal 交易记录。", "Order not found. Check your PayPal activity.") :
      status === "paid" ? t("付款成功，交易号 ", "Payment received · ") + receipt :
      status === "restricted" ? t("收货地区或报价不匹配。请重新选择目的地或询价。", "Destination or quote mismatch. Check the destination or inquire.") :
      status === "pending" ? t("尚未确认到账，请核对 PayPal 交易记录后联系商店，勿重复付款。", "Payment unconfirmed. Check PayPal and contact the shop before trying again.") :
      <><strong>{item.name} × 1 · {name} · {money(pending.total)}</strong>
        <button className="peh-primary" disabled={status === "busy"} onClick={confirm}>{t("确认付款", "Confirm payment")}</button></>}
    <a href={location.pathname}>{t("返回商店", "Return to shop")}</a>
  </section>;
}
