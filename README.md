# Zekai Lin Portfolio

## 商店销售设置

打开 `/shop/admin`，在「国家与地区」搜索目的地，选择直接购买并填写单件美元运费（包邮填 0）。「商品与价格」单独设置可售商品和美元售价。未勾选、不支持、无支付配置或读取失败时只接受询价。请先确认授权、库存、税费和寄送限制。页面不自动代缴税费，也没有库存预留或自动发货。

- 文件模式下，导出并替换根目录 `shop-markets.json`，通过 GitHub Desktop 提交并推送 main。金额以美分存储，`direct` 的键为地区代码，`prices` 的键为商品 ID。访客只能导出，不能修改线上配置。
- 在线模式下，在 Cloudflare D1 创建数据库，在控制台运行 [建表 SQL](migrations/0001_shop.sql)。在 Pages 项目的生产设置下绑定 D1，变量名 `SHOP_DB`。在变量和密钥中添加加密的 `SHOP_ADMIN_KEY`（至少 32 字符的随机密钥，建议用密码管理器生成）。重新部署后在自己的正式域名登录。首次在线保存前以 JSON 为初始值，此后数据库优先。移除商品前先从直购配置撤下。请为管理接口设置限流并妥善保存密钥。
- 收款与后台独立。Pages 生产环境配置 `PAYPAL_MODE=sandbox`、`PAYPAL_CLIENT_ID` 和加密的 `PAYPAL_SECRET`，重新部署，先用沙盒商户和沙盒买家走完支付、改地址拒绝、取消和退款测试。准备好后才换为正式凭据及 `PAYPAL_MODE=live`。关闭收款可移除模式变量并重新部署。预览环境不要绑定生产数据或密钥。密钥不要放入 Git、VITE_ 变量或聊天。
- 直购仅支持单件，按目的地固定运费。PayPal 选择地址后返回本店确认，服务端重新核对报价和地址国家，再请求扣款。商家在 PayPal 核对成功交易、收货地址和明细后手工发货。遇到状态不确定先查交易，不要重复支付。
- 用 Node 22.13+ 运行 `node --test tests/shop.test.js`。普通 Vite 预览只支持文件配置，Pages Functions 由 Cloudflare 部署。

React + Vite portfolio prepared for Cloudflare Pages.

Edit the bilingual homepage introduction in the root-level `profile.txt`. Keep the `[zh]` and `[en]` section markers, and separate paragraphs with a blank line.

## Cloudflare Pages settings

- Framework preset: `Vite`
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: `/`
- Node.js version: `22`

## Local development

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
```

