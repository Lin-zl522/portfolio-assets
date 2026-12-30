import { handle } from "../../../server/shop.js";
import defaults from "../../../shop-markets.json";
import products from "../../../shop-products.json";

export const onRequest = context => handle(context, defaults, products);
