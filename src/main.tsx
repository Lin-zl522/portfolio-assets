import React from "react";
import { createRoot } from "react-dom/client";
const isShop = /^\/(?:(?:cn|en)\/)?shop\/?$/i.test(location.pathname);
const page = isShop ? import("./Shop") : import("./App");
page.then(({ default: Page }) => {
  createRoot(document.getElementById("root")!).render(
    <React.StrictMode><Page /></React.StrictMode>,
  );
});

