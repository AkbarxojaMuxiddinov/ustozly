import { getLang, t } from "./i18n.js";

export const DAYS = ["Du", "Se", "Cho", "Pa", "Ju", "Sha", "Ya"];

const DAY_NAMES = {
  uz: ["Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba", "Yakshanba"],
  ru: ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"],
};
const MONTHS = {
  uz: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"],
  ru: ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"],
};
const RU_DATE_MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const RU_DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export const $ = (id) => document.getElementById(id);

export function esc(value) {
  const symbols = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value ?? "").replace(/[&<>"']/g, (symbol) => symbols[symbol]);
}

export function money(value) {
  return `${String(value).replace(/\B(?=(\d{3})+$)/g, "\u00a0")}\u00a0${t("currency")}`;
}

export function todayISO() {
  return isoDate(new Date());
}

export function isoDate(date) {
  const now = date;
  const two = (number) => String(number).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

const weekday = (date = new Date()) => (date.getDay() + 6) % 7;

export function fromISO(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function todayText(now = new Date()) {
  const day = DAY_NAMES[getLang()][weekday(now)];
  if (getLang() === "ru") return `${day}, ${now.getDate()} ${RU_DATE_MONTHS[now.getMonth()]}`;
  return `${day}, ${now.getDate()}-${MONTHS.uz[now.getMonth()]}`;
}

export const monthName = (date = new Date()) => MONTHS[getLang()][date.getMonth()];

export const dayName = (day) => (getLang() === "ru" ? RU_DAYS[DAYS.indexOf(day)] ?? day : day);

export const groupDays = (group) => group.lesson_days.split(/[^A-Za-z]+/).filter(Boolean);

export const isToday = (group) => groupDays(group).includes(DAYS[weekday()]);

let toastTimer;

export function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.remove("show"), 3200);
}

const closeIcon = `<svg viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15"/></svg>`;

export function openSheet(title, content) {
  const sheet = $("sheet");
  sheet.innerHTML = `
    <div class="sheet-head">
      <h2>${esc(title)}</h2>
      <button class="close" data-action="close-sheet" aria-label="${t("close")}">${closeIcon}</button>
    </div>
    ${content}`;
  if (!sheet.open) sheet.showModal();
}

export const closeSheet = () => $("sheet").close();
