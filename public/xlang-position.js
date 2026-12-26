// Языковой переключатель в шапке Vikser: не перекрывает cookie-баннер,
// плавающие контакты и мобильную панель «Позвонить / Получить расчёт».
(function () {
  function ensureCss() {
    if (document.getElementById("xlang-pos-css")) return;
    var s = document.createElement("style");
    s.id = "xlang-pos-css";
    s.textContent = ".xlang--top .xlang__menu{top:calc(100% + 8px);bottom:auto}";
    document.head.appendChild(s);
  }

  function place() {
    var x = document.querySelector(".xlang");
    if (!x) return;
    ensureCss();
    var w = window.innerWidth;
    if (w <= 1100) {
      // В мобильной/планшетной шапке между логотипом и бургером.
      x.style.left = "auto";
      x.style.right = "62px";
      x.style.top = "18px";
      x.style.bottom = "auto";
      x.classList.add("xlang--top");
      return;
    }
    // Десктоп: обычный нижний правый угол; при открытом cookie-баннере
    // поднять переключатель над баннером, чтобы не перекрывать «Понятно».
    x.style.left = "auto";
    x.style.right = "14px";
    x.style.top = "auto";
    x.style.bottom = "";
    x.classList.remove("xlang--top");
    var cookie = document.querySelector(".cookie");
    if (cookie) {
      var rect = cookie.getBoundingClientRect();
      if (rect.height > 0 && rect.top < window.innerHeight) {
        x.style.bottom = Math.round(window.innerHeight - rect.top + 10) + "px";
      }
    }
  }

  place();
  window.addEventListener("load", place);
  window.addEventListener("resize", place);
  window.addEventListener("scroll", place, { passive: true });
  setInterval(place, 1000);
})();
