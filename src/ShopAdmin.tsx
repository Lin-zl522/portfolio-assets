import React, { useEffect, useState } from "react";
import products from "../shop-products.json";
import { codes, has, searchRegions } from "./markets";
import { api, fallback, type Settings, type Rules } from "./marketApi";
import logo from "../UI/预定调和_Logo_宽.png";

function Dollars({ cents, set, positive = false, label }: {
  cents: number; set: (value: number) => void; positive?: boolean; label: string
}) {
  return <label className="dollars">US$ <input type="number" aria-label={label} step="0.01"
    min={positive ? 0.01 : 0} max={99999.99} required defaultValue={cents < 0 ? "" : cents / 100}
    onChange={e => set(e.target.validity.valid ? Math.round(e.target.valueAsNumber * 100) : -1)} /></label>;
}

export default function ShopAdmin() {
  const [settings, setSettings] = useState<Settings>(fallback);
  const [draft, setDraft] = useState<Rules>(fallback.rules);
  const [generation, reset] = useState(0);
  const [tab, setTab] = useState("markets");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [message, setMessage] = useState("");
  const [key, setKey] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [busy, setBusy] = useState(true);
  const [offline, setOffline] = useState(false);
  const apply = (s: Settings) => { setSettings(s); setDraft(s.rules); };
  useEffect(() => {
    document.title = "销售设置 · 预定调和";
    api("markets").then(apply).catch(() => setOffline(true)).finally(() => setBusy(false));
  }, []);
  const changed = JSON.stringify(settings.rules) !== JSON.stringify(draft);
  useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  const count = Object.keys(draft.direct).length;
  const invalid = Object.values(draft.direct).some(v => v < 0) || Object.values(draft.prices).some(v => v <= 0);
  const regions = searchRegions(query).filter(r => filter === "all" || has(draft.direct, r.code) === (filter === "direct"));
  function edit(group: keyof Rules, id: string, amount?: number) {
    const next = { ...draft[group] };
    if (amount === undefined) delete next[id];
    else next[id] = amount;
    setDraft({ ...draft, [group]: next });
    setMessage("");
  }
  async function submit() {
    if (busy) return;
    setBusy(true);
    try {
      const data = await api("admin", unlocked ? { rules: draft, revision: settings.revision } : { read: true }, key);
      apply(data);
      setMessage(unlocked ? "已保存。商店刷新后将应用新设置。" : "已登录");
      setUnlocked(true);
    } catch (e) {
      const error = (e as Error).message;
      setMessage(error === "conflict" ? "设置已在别处更新，请刷新后再修改。" :
        error === "unauthorized" ? "管理密钥不正确。" : "连接失败，未确认保存。请刷新核对。");
    } finally { setBusy(false); }
  }
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(draft, null, 2) + "\n"], { type: "application/json" }));
    link.download = "shop-markets.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    setMessage(settings.revision ? "已导出备份，数据库设置未更改。" : "已导出。替换仓库根目录的 shop-markets.json 并推送到 main 后生效。");
  }
  const locked = settings.online && !unlocked;
  return <main className="markets">
    <header><img src={logo} alt="Pre+Established Harmony"/><a href="/cn/shop">查看商店</a></header>
    <h1>销售设置</h1>
    {busy && !unlocked ? <p>读取设置中…</p> : offline && !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) ?
      <p role="alert">暂时无法读取销售设置。<button onClick={() => location.reload()}>重新连接</button></p> :
      settings.storage === "database" && !settings.online ?
      <p role="alert">数据库已连接，在线编辑已锁定。请在 Cloudflare 生产环境中设置至少 32 个字符的管理密钥，保存后重新部署。</p> :
      locked ? <form onSubmit={e => { e.preventDefault(); submit(); }}>
      <label>管理密钥 <input type="password" autoComplete="current-password" required value={key} onChange={e => setKey(e.target.value)}/></label>
      <button className="save">登录</button><p role="status">{message}</p>
    </form> : <>
      {!settings.online && settings.revision > 0 && <p className="hint">正在使用数据库配置，在线保存已锁定。请恢复管理密钥，导出仅供备份。</p>}
      {!settings.online && !settings.revision && <p className="hint">{offline ? "无法连接后台，当前显示随网站发布的配置。" : "文件管理模式。"}
        这里的修改只在本页预览。导出配置并替换仓库中的同名文件，提交并推送后生效。在线写入需绑定数据库和管理密钥。</p>}
      <p>{settings.payment === "off" ? "尚未接通收款，所有地区仅可询价。" :
        settings.payment === "sandbox" ? "PayPal 沙盒，仅测试，不会真实扣款。" : "PayPal 正式收款已开启。"}
        仅已定价商品在直购地区可结算。每单一件，运费按目的地固定，价格与运费均以美元计。</p>
      <div className="bar">
        <div>{["markets", "prices"].map((value,i) => <button key={value} aria-pressed={tab === value} onClick={() => setTab(value)}>
          {i === 0 ? "国家与地区" : "商品与价格"}</button>)}</div>
        <div>
          {unlocked && <button disabled={busy} onClick={() => { apply(settings); setUnlocked(false); setKey(""); setMessage(""); }}>退出</button>}
          <button disabled={!changed || busy} onClick={() => { reset(n => n+1); setDraft(settings.rules); setMessage(""); }}>撤销修改</button>
          <button className="save" disabled={invalid || busy || (unlocked && !changed)} onClick={unlocked ? submit : download}>
            {unlocked ? "保存设置" : "导出配置"}</button>
        </div>
      </div>
      <div role="status">{invalid ? "请输入有效的金额，运费可为 0，商品价格必须大于 0。" : message || (changed ? "有未发布的修改" : "")}</div>
      <fieldset disabled={busy} style={{border:0, margin:0, padding:0, minWidth:0}}>
      {tab === "markets" ? <>
        <div className="filters">
          <input type="search" placeholder="搜索国家、地区或两位代码" aria-label="搜索国家或地区" value={query} onChange={e => setQuery(e.target.value)}/>
          <div>{["all","direct","inquiry"].map((type,i) => <button key={type} aria-pressed={filter === type} onClick={() => setFilter(type)}>
            {["全部","直接购买","仅询价"][i]} {[codes.length,count,codes.length-count][i]}</button>)}</div>
        </div>
        {!regions.length && <p>未找到匹配的地区。</p>}
        {regions.map(r => {
          const direct = has(draft.direct, r.code);
          return <section key={generation + r.code}>
            <div><strong>{r.zh}</strong><small>{r.code} · {r.en}</small></div>
            <div className="switch">
              <button disabled={busy} aria-pressed={!direct} onClick={() => edit("direct", r.code)}>仅询价</button>
              <button disabled={busy} aria-pressed={direct} onClick={() => !direct && edit("direct", r.code, -1)}>直接购买</button>
            </div>
            {direct && <div>运费 <Dollars label={r.zh + "运费"} cents={draft.direct[r.code]} set={v => edit("direct", r.code, v)}/></div>}
          </section>;
        })}
      </> : <>
        <p>仅为已获授权、可发货的商品设置价格。开启前请核实税费、进口限制和库存。</p>
        {products.map(p => <section key={generation + p.id}>
          <strong>{p.name}</strong>
          <label><input type="checkbox" checked={has(draft.prices, p.id)} disabled={busy}
            onChange={e => edit("prices", p.id, e.target.checked ? -1 : undefined)} /> 开放直购</label>
          {has(draft.prices,p.id) && <Dollars positive label={p.name + "售价"} cents={draft.prices[p.id]} set={v => edit("prices",p.id,v)}/>}
        </section>)}
      </>}
      </fieldset>
    </>}
  </main>;
}
