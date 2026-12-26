import { getLang, setLang, t } from "./i18n.js";

const root = document.documentElement;

const themeIcon = `
  <svg class="icon sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400"/></svg>
  <svg class="icon moon" viewBox="0 0 24 24"><path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/></svg>`;

function drawControls() {
  document.querySelectorAll("[data-controls]").forEach((box) => {
    box.innerHTML = `
      <div class="segments language" role="group" aria-label="${t("language")}" style="--count:2;--active:${getLang() === "ru" ? 1 : 0}">
        <button type="button" data-lang="uz" aria-pressed="${getLang() === "uz"}">UZ</button>
        <button type="button" data-lang="ru" aria-pressed="${getLang() === "ru"}">RU</button>
      </div>
      <button type="button" class="round" data-theme aria-label="${t(root.classList.contains("light") ? "darkTheme" : "lightTheme")}">${themeIcon}</button>`;
  });
}

function translatePage() {
  root.lang = getLang();
  document.querySelectorAll("[data-t]").forEach((element) => (element.textContent = t(element.dataset.t)));
  document.querySelectorAll("[data-t-label]").forEach((element) => element.setAttribute("aria-label", t(element.dataset.tLabel)));
  drawControls();
}

function paintBrowserBar() {
  document.querySelector('meta[name="theme-color"]').content = root.classList.contains("light") ? "#f1effb" : "#0f0e18";
}

function switchTheme() {
  const light = root.classList.toggle("light");
  localStorage.setItem("theme", light ? "light" : "dark");
  paintBrowserBar();
  document.querySelectorAll("[data-theme]").forEach((button) => button.setAttribute("aria-label", t(light ? "darkTheme" : "lightTheme")));
}

function switchLang(button) {
  const box = button.closest("[data-controls]");
  setLang(button.dataset.lang);
  translatePage();
  box.querySelector(`[data-lang="${getLang()}"]`).focus({ preventScroll: true });
  window.dispatchEvent(new Event("language"));
}

export function setupPrefs() {
  translatePage();
  paintBrowserBar();
  document.addEventListener("click", (event) => {
    const lang = event.target.closest("[data-lang]");
    if (lang && lang.dataset.lang !== getLang()) switchLang(lang);
    if (event.target.closest("[data-theme]")) switchTheme();
  });
}
