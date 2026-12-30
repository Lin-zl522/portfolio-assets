import React from "react";
import "./shop.css";
import "./admin.css";
import { createRoot } from "react-dom/client";
const isShop = /^\/(?:(?:cn|en)\/)?shop\/?$/i.test(location.pathname);
const isAdmin = /^\/shop\/admin\/?$/i.test(location.pathname);
const page = isAdmin ? import("./ShopAdmin") : isShop ? import("./Shop") : import("./App");
page.then(({ default: Page }) => {
  createRoot(document.getElementById("root")!).render(
    <React.StrictMode><Page /></React.StrictMode>,
  );
});

