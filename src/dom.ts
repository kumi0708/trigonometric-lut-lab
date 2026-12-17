export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
let english = false;
export const isEnglish = () => english;
export const L = (ja: string, en: string) => english ? en : ja;
export const num = (n: number) => n.toLocaleString('en-US');
/** 日本語をHTML本文に、英語をdata-enに持たせて切り替える */
export function setEnglish(v: boolean) {
  english = v; document.documentElement.lang = v ? 'en' : 'ja';
  document.querySelectorAll<HTMLElement>('[data-en]').forEach(e => { e.dataset.ja ??= e.innerHTML; e.innerHTML = v ? e.dataset.en! : e.dataset.ja; });
}
