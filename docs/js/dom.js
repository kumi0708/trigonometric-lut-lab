export const $ = (id) => document.getElementById(id);
let english = false;
export const isEnglish = () => english;
export const L = (ja, en) => english ? en : ja;
export const num = (n) => n.toLocaleString('en-US');
/** 日本語をHTML本文に、英語をdata-enに持たせて切り替える */
export function setEnglish(v) {
    english = v;
    document.documentElement.lang = v ? 'en' : 'ja';
    document.querySelectorAll('[data-en]').forEach(e => { e.dataset.ja ??= e.innerHTML; e.innerHTML = v ? e.dataset.en : e.dataset.ja; });
}
