import { mountApp } from "./ui/app.ts";
import "./styles/global.css";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("アプリの表示先が見つかりません。");
mountApp(root);
