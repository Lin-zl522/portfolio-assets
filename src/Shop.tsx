import React, { useEffect, useRef, useState } from "react";
import products from "../shop-products.json";
import logo from "../UI/预定调和_Logo_宽.png";
import "./shop.css";

type Item = (typeof products)[number];
type Panel = "list" | "about" | "shipping" | Item;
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
  const listTitle = t("询价单", "Inquiry");
  const subject = t("预定调和 · 作品询价", "Pre+Established Harmony · Inquiry");
  const body = [
    t("你好，我想了解以下作品的发售计划、价格和运费。", "Hello, could you confirm availability, pricing and shipping for these items?"),
    "", ...selected.map(p => p.name + " × " + list[p.id]), "",
    t("收件国家或地区及邮编：", "Destination country and postal code: "),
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
    <div className="peh-notice">{t("商店预览中 · 可邮件询价，暂未开放下单", "Shop preview · Email inquiries only. Orders are not yet open.")}</div>
    <div className="peh-wrap">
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
            <small>{sections[p.series]} · {t("展示样品", "Preview")}</small>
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
            <p>{t("图片为作品展示，暂未发售。套件内容、价格与发货时间请邮件咨询。", "Shown as a portfolio sample. Not on sale. Ask about kit contents, pricing and release plans by email.")}</p>
            <button className="peh-primary" onClick={() => { change(item.id, 1); setPanel("list"); }}>
              {t("加入询价单", "Add to inquiry")}
            </button>
            <button className="peh-text" onClick={() => setPanel("shipping")}>{shipping}</button>
          </div>
        </>}
        {panel === "list" && <div>
          <h2 id="peh-heading">{listTitle} ({count})</h2>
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
            <p>{t("请在邮件里补充收件国家或地区和邮编，方便确认运费。询价不会生成订单或扣款。", "Include your country and postal code for a shipping estimate. An inquiry does not place an order or take payment.")}</p>
            <a className="peh-primary" href={mail}>{t("打开邮件草稿", "Draft inquiry email")}</a>
            <p className="peh-address">{email}</p>
          </>}
          <button className="peh-text" onClick={close}>{t("继续浏览", "Continue browsing")}</button>
        </div>}
        {panel === "about" && <div>
          <h2 id="peh-heading">{about}</h2>
          <p>{t("预定调和是林则恺的个人商店。这里收录了我制作的机甲模型、微缩场景和桌面小物，也是未来发布 GK 套件的地方。", "Pre+Established Harmony is Zekai Lin’s shop for mecha builds, miniature scenes and tabletop objects. Future garage kit releases will appear here.")}</p>
          <p>{t("目前展示的是作品样品，尚未开放购买。", "The current collection is for viewing only.")}</p>
          <a className="peh-text" href={t("/cn", "/en")}>{portfolio}</a>
        </div>}
        {panel === "shipping" && <div>
          <h2 id="peh-heading">{shipping}</h2>
          <p>{t("计划从中国大陆发货。请先将感兴趣的款式加入询价单，并在邮件中注明数量、目的地和邮编。", "Dispatch is planned from mainland China. Add items to your inquiry and email the quantities, destination country and postal code.")}</p>
          <p>{t("可寄地区、运费、进口税费承担方式和制作周期需逐单确认。当前不接受付款或预订。", "Destinations, shipping costs, responsibility for import charges and lead times will be confirmed individually. Payments and reservations are closed.")}</p>
          <a className="peh-text" href={"mailto:" + email}>{email}</a>
        </div>}
      </div>
    </dialog>
  </div>;
}
