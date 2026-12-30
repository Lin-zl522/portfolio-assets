export const codes = `AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ
BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ
CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ
EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY
HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ
LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ
NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW
SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ
UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW`.split(/\s+/);

const zh = new Intl.DisplayNames("zh-CN", { type: "region" });
const en = new Intl.DisplayNames("en", { type: "region" });
export const regions = codes.map(code => ({ code, zh: zh.of(code), en: en.of(code) }));

export function searchRegions(query, english = false) {
  const key = query.trim().toLowerCase();
  const lang = english ? "en" : "zh";
  return regions.filter(r => [r.zh, r.en, r.code].some(s => s.toLowerCase().includes(key)))
    .sort((a, b) => Number(b.code.toLowerCase() === key) - Number(a.code.toLowerCase() === key)
      || a[lang].localeCompare(b[lang], lang));
}

export const money = cents => "US$" + (cents / 100).toFixed(2);
const validAmount = n => Number.isSafeInteger(n) && n >= 0 && n <= 9999999;
export const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

export function validRules(rules, products) {
  const record = x => x !== null && typeof x === "object" && !Array.isArray(x);
  return record(rules) && record(rules.direct) && record(rules.prices)
    && Object.keys(rules).every(k => k === "direct" || k === "prices")
    && Object.entries(rules.direct).every(([code, fee]) => codes.includes(code) && validAmount(fee))
    && Object.entries(rules.prices).every(([id, price]) =>
      products.some(p => p.id === id) && validAmount(price) && price > 0);
}

// A single-item checkout. Product prices and shipping are integer USD cents.
export function quote(rules, country, id) {
  if (!codes.includes(country) || !has(rules.direct, country) || !has(rules.prices, id)) return null;
  const price = rules.prices[id], shipping = rules.direct[country];
  if (!validAmount(price) || !price || !validAmount(shipping)) return null;
  return { price, shipping, total: price + shipping };
}
