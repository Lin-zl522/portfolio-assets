import React, { useEffect, useRef, useState } from "react";
import products from "../shop-products.json";
import logo from "../UI/预定调和_Logo_宽.png";
import { api, fallback } from "./marketApi";
import { quote, money, regions, searchRegions, has } from "./markets";
import { Buy, Review } from "./Checkout";

type Item = (typeof products)[number];
type Panel = "list" | "about" | "shipping" | "destination" | Item;
type List = Record<string, number>;
const storageKey = "peh-inquiry-v1";
const email = "zekailin522@outlook.com";
const photo = (path: string) => "/shop-images/" + encodeURIComponent(path);

function readList(): List {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
    const list: List = {};
    for (const { id } of products) {
      const count = saved?.[id];
      if (Number.isInteger(count) && count > 0 && count <= 99) list[id] = count;
    }
    return list;
  } catch { return {}; }
}

export default function Shop() {
  const en = /^\/en\//i.test(location.pathname);
  const t = (zh: string, english: string) => en ? english : zh;
  const [series, setSeries] = useState("all");
  const [settings, setSettings] = useState(fallback);
  const [country, setCountry] = useState(() => {
    try { return localStorage.getItem("peh-country") || ""; } catch { return ""; }
  });
  const [query, setQuery] = useState("");
  const [resume, setResume] = useState<Panel | null>(null);
  const region = regions.find(r => r.code === country);
  const destination = region?.[en ? "en" : "zh"] || t("选择收货地区", "Select destination");
  const direct = !!region && settings.payment !== "off" && has(settings.rules.direct, country)
    && Object.keys(settings.rules.prices).length > 0;
  const pricing = (id: string) => direct ? quote(settings.rules, country, id) : null;
  const inquiry = t("仅询价", "Inquiry only");
  const marketLabel = direct ? (settings.payment === "sandbox" ? t("仅测试", "Test only") :
    t("部分商品可直接购买", "Direct purchase on eligible items")) : inquiry;
  useEffect(() => {
    let current = true;
    const load = () => api("markets").then(data => { if (current) setSettings(data); })
      .catch(() => { if (current) setSettings(fallback); });
    load();
    window.addEventListener("focus", load);
    return () => { current = false; window.removeEventListener("focus", load); };
  }, []);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [list, setList] = useState(readList);
  const [imageIndex, setImageIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const sections: Record<string, string> = {
    all: t("全部作品", "All items"), model: t("GK 与模型", "GK & Models"), object: t("物件与周边", "Objects")
  };
  const shown = products.filter(p => series === "all" || p.series === series);
  const selected = products.filter(p => list[p.id]);
  const count = selected.reduce((sum, p) => sum + list[p.id], 0);
  const item = typeof panel === "object" ? panel : null;
  const amount = item && pricing(item.id);
  function choose() {
    setQuery("");
    setResume(panel);
    setPanel("destination");
  }
  function select(code: string) {
    setCountry(code);
    try { localStorage.setItem("peh-country", code); } catch { /* Session only */ }
    if (resume) setPanel(resume);
    else dialog.current?.close();
  }
  const listTitle = t("询价单", "Inquiry");
  const subject = t("预定调和 · 作品询价", "Pre+Established Harmony · Inquiry");
  const body = [
    t("你好，我想了解以下作品的发售计划、价格和运费。", "Hello, could you confirm availability, pricing and shipping for these items?"),
    "", ...selected.map(p => p.name + " × " + list[p.id]), "",
    t("收货地区：", "Destination: ") + (region ? destination + " (" + country + ")" : ""),
    t("邮编：", "Postal code: "),
  ].join("\n");
  const mail = "mailto:" + email + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);

  useEffect(() => {
    document.documentElement.lang = en ? "en" : "zh-CN";
    document.title = en ? "Pre+Established Harmony — Shop" : "预定调和商店 · Pre+Established Harmony";
  }, [en]);
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(list)); } catch { /* Session only. */ }
  }, [list]);
  useEffect(() => {
    if (!panel) return;
    const el = dialog.current!;
    if (!el.open) el.showModal();
    el.scrollTop = 0;
    el.querySelector("button")?.focus({ preventScroll: true });
  }, [panel]);

  function change(id: string, delta: number) {
    setList(prev => ({ ...prev, [id]: Math.max(0, Math.min(99, (prev[id] || 0) + delta)) }));
  }
  const openItem = (p: Item) => { setImageIndex(0); setPanel(p); };
  const close = () => dialog.current?.close();
  const about = t("关于商店", "About");
  const shipping = t("配送与订购", "Shipping");
  const portfolio = t("返回作品集", "Portfolio");
  return <div className="peh">
    <div className="peh-notice">
      <button onClick={choose}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20"/>
        </svg>
        {region ? t("配送至 ", "Ship to ") : ""}{destination} · {region ? marketLabel : t("查看购买方式", "Check availability")}
        <span aria-hidden="true">⌄</span>
      </button>
    </div>
    <div className="peh-wrap">
      <Review en={en} />
      <header>
        <h1><a href={t("/cn/shop", "/en/shop")}><img src={logo} alt="Pre+Established Harmony" /></a></h1>
        <div className="peh-tools">
          <a href={t("/en/shop", "/cn/shop")} aria-label={t("Switch to English", "切换为中文")}>中 / EN</a>
          <button onClick={() => setPanel("list")}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 8h16l1 13H3L4 8ZM8 10V6a4 4 0 0 1 8 0v4"/></svg>
            {listTitle} ({count})
          </button>
        </div>
      </header>
      <main>
        <aside>
          <div className="peh-mark">预定调和<span>商店</span></div>
          <nav aria-label={t("分类", "Collections")}>
            {Object.entries(sections).map(([key, label]) => <button key={key} aria-pressed={series === key} onClick={() => setSeries(key)}>{label}</button>)}
          </nav>
          <nav className="peh-links">
            <button onClick={() => setPanel("about")}>{about}</button>
            <button onClick={() => setPanel("shipping")}>{shipping}</button>
            <a href={"mailto:" + email}>{t("联系我", "Contact")}</a>
            <a href={t("/cn", "/en")}>{portfolio}</a>
          </nav>
        </aside>
        <section className="peh-grid" aria-label={sections[series]}>
          {shown.map(p => <button key={p.id} className="peh-tile" onClick={() => openItem(p)}>
            <span className="peh-image">
              <img src={photo(p.images[0])} alt="" />
              {p.images[1] && <img className="peh-alt" loading="lazy" src={photo(p.images[1])} alt="" />}
            </span>
            <span className="peh-caption"><strong>{p.name}</strong><span aria-hidden="true">＋</span></span>
            <small>{sections[p.series]} · {pricing(p.id) ? money(pricing(p.id).price) : region ? inquiry : t("查看详情", "Details")}</small>
          </button>)}
        </section>
      </main>
      <footer>
        <div>© Pre+Established Harmony</div>
        <nav>
          <button onClick={() => setPanel("about")}>{about}</button>
          <button onClick={() => setPanel("shipping")}>{shipping}</button>
          <a href={"mailto:" + email}>{t("联系我", "Contact")}</a>
          <a href={t("/cn", "/en")}>{portfolio}</a>
        </nav>
      </footer>
    </div>
    <dialog ref={dialog} aria-labelledby="peh-heading" onClose={() => setPanel(null)}
      onClick={e => { if (e.target === e.currentTarget) close(); }} className={item ? "peh-product" : ""}>
      <div className="peh-inner">
        <button className="peh-close" onClick={close} aria-label={t("关闭", "Close")}>×</button>
        {panel === "destination" && <div>
          <h2 id="peh-heading">{t("收货国家或地区", "Shipping destination")}</h2>
          <input type="search" aria-label={t("搜索地区", "Search destinations")} className="peh-search" value={query}
            onChange={e => setQuery(e.target.value)} placeholder={t("输入中文、英文或地区代码", "Search by name or code")} />
          <div className="peh-regions">
            {searchRegions(query, en).map(r => <button key={r.code} aria-pressed={r.code === country} onClick={() => select(r.code)}>
              <span>{r[en ? "en" : "zh"]} <small>{r.code}</small></span>
              {r.code === country && <span>✓</span>}
            </button>)}
            {!searchRegions(query, en).length && <p>{t("未找到匹配的地区", "No matches")}</p>}
          </div>
        </div>}
        {item && <>
          <div className="peh-photos">
            <img src={photo(item.images[imageIndex])} alt={item.name} />
            <div>{item.images.map((src, i) => <button key={src} aria-label={t("查看图片 ", "View image ") + (i + 1)}
              aria-pressed={imageIndex === i} onClick={() => setImageIndex(i)}><img src={photo(src)} alt="" /></button>)}</div>
          </div>
          <div>
            <small>{sections[item.series]}</small>
            <h2 id="peh-heading">{item.name}</h2>
            <p>{t(item.zh, item.en)}</p>
            <button className="peh-text" onClick={choose}>{destination}{region && " · " + t("修改", "Change")}</button>
            {amount ? <Buy key={country + item.id} country={country} id={item.id} amount={amount} en={en} sandbox={settings.payment === "sandbox"} /> :
              <p>{region ? t("该作品在所选地区仅接受询价。", "This item is inquiry only for your destination.") :
                t("选择收货地区查看能否直接购买，也可以先询价。", "Choose a destination to check availability or send an inquiry.")}</p>}
            <button className={amount ? "peh-text" : "peh-primary"} onClick={() => { change(item.id, 1); setPanel("list"); }}>
              {t("加入询价单", "Add to inquiry")}
            </button>
            <button className="peh-text" onClick={() => setPanel("shipping")}>{shipping}</button>
          </div>
        </>}
        {panel === "list" && <div>
          <h2 id="peh-heading">{listTitle} ({count})</h2>
          <button className="peh-text" onClick={choose}>{destination}{region && " · " + t("修改", "Change")}</button>
          {!count ? <p>{t("询价单还是空的。在作品详情中加入感兴趣的款式。", "Your list is empty. Open an item to add it to your inquiry.")}</p> : <>
            {selected.map(p => <div className="peh-line" key={p.id}>
              <button onClick={() => openItem(p)}><img src={photo(p.images[0])} alt={p.name}/></button>
              <div><strong>{p.name}</strong>
                <div className="peh-step">
                  <button aria-label={t("减少 ", "Decrease ") + p.name} onClick={() => change(p.id, -1)}>−</button>
                  <span aria-live="polite">{list[p.id]}</span>
                  <button disabled={list[p.id] >= 99} aria-label={t("增加 ", "Increase ") + p.name} onClick={() => change(p.id, 1)}>+</button>
                </div>
              </div>
              <button className="peh-remove" onClick={() => change(p.id, -list[p.id])}>{t("移除", "Remove")}</button>
            </div>)}
            <p>{region ? t("已填入收货地区，请在邮件中补充邮编。询价不会生成订单或扣款。", "Your destination is included. Add your postal code for a shipping estimate. No order or payment is made.") : t("请在邮件里补充收件国家或地区和邮编，方便确认运费。询价不会生成订单或扣款。", "Include your country and postal code for a shipping estimate. An inquiry does not place an order or take payment.")}</p>
            <a className="peh-primary" href={mail}>{t("打开邮件草稿", "Draft inquiry email")}</a>
            <p className="peh-address">{email}</p>
          </>}
          <button className="peh-text" onClick={close}>{t("继续浏览", "Continue browsing")}</button>
        </div>}
        {panel === "about" && <div>
          <h2 id="peh-heading">{about}</h2>
          <p>{t("预定调和是林则恺的个人商店。这里收录了我制作的机甲模型、微缩场景和桌面小物，也是未来发布 GK 套件的地方。", "Pre+Established Harmony is Zekai Lin’s shop for mecha builds, miniature scenes and tabletop objects. Future garage kit releases will appear here.")}</p>
          <p>{t("可购买的款式随收货地区而异。", "Availability varies by destination.")}</p>
          <a className="peh-text" href={t("/cn", "/en")}>{portfolio}</a>
        </div>}
        {panel === "shipping" && <div>
          <h2 id="peh-heading">{shipping}</h2>
          <button className="peh-text" onClick={choose}>{destination} · {marketLabel}</button>
          <p>{t("从中国大陆发货。选择收货地区后，可直购的商品会显示美元价格和单件运费，结算时请使用相同地区的地址。", "Ships from mainland China. Select your destination for USD prices and shipping on eligible items. Use the same destination at checkout.")}</p>
          <p>{t("如需订购多件或商品仅可询价，请邮件确认配送、税费和制作周期。", "For multiple items or inquiry-only destinations, email us to confirm delivery, duties and lead times.")}</p>
          <a className="peh-text" href={"mailto:" + email}>{email}</a>
        </div>}
      </div>
    </dialog>
  </div>;
}
