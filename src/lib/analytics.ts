import { METRIKA_ID } from "@/lib/site";

/** Декларация типа для счётчика Метрики. */
declare global {
  interface Window {
    ym?: ((id: number, action: string, ...args: unknown[]) => void) & { a?: unknown[][] };
  }
}

/**
 * Отправка цели в Метрику. Если счётчик не подключён (нет VITE_METRIKA_ID),
 * вызовы молча игнорируются — код не ломается и ничего не отправляет.
 */
export function reachGoal(name: string): void {
  if (!METRIKA_ID || typeof window === "undefined") return;
  window.ym?.(Number(METRIKA_ID), "reachGoal", name);
}

/**
 * Официальный код счётчика Метрики. Возвращает пустую строку, если ID не задан,
 * — тогда на сайте нет ни счётчика, ни cookie.
 *
 * Код вставляется в <head> статически (см. __root.tsx), а не через useEffect:
 * так счётчик запускается сразу при разборе HTML и не зависит от гидратации.
 */
export function metrikaSnippet(): string {
  if (!METRIKA_ID) return "";
  return `(function(m,e,t,r,i,k,a){
        m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
        m[i].l=1*new Date();
        for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
        k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
    })(window, document,'script','https://mc.yandex.ru/metrika/tag.js?id=${METRIKA_ID}', 'ym');

    ym(${METRIKA_ID}, 'init', {ssr:true, webvisor:true, clickmap:true, ecommerce:"dataLayer", referrer: document.referrer, url: location.href, accurateTrackBounce:true, trackLinks:true});`;
}
