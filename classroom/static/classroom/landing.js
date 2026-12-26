import { $, dayName, money, monthName, todayText } from "./helpers.js";
import { t } from "./i18n.js";
import { changeMark, countMarks, enterRoom, roomHTML } from "./room.js";

const students = ["Aziza", "Bekzod", "Dilnoza", "Jasur", "Kamola", "Laziz", "Madina", "Otabek"]
  .map((full_name, id) => ({ id, full_name }));
const marks = Object.fromEntries(students.map((student) => [student.id, "present"]));

const PRICE = 500000;
const debtors = [{ name: "Jasur Toshmatov", paid: false }, { name: "Madina Yusupova", paid: false }];

const demoBoard = () => `<h2>IELTS 1</h2><p>${todayText()}</p><p class="demo-count" id="demoCount">${countMarks(students, marks)}</p>`;

function groupDemo() {
  const days = ["Du", "Cho", "Ju"];
  return `
    <div class="demo-card">
      <b class="demo-name">IELTS 1</b>
      <span class="soft">${t("demoSubject")}</span>
      <div class="demo-days">${["Du", "Se", "Cho", "Pa", "Ju", "Sha", "Ya"].map((day) => `<i class="${days.includes(day) ? "on" : ""}">${dayName(day)}</i>`).join("")}</div>
      <p><strong>${money(PRICE)}</strong> <span class="soft">${t("perMonth")}</span></p>
    </div>`;
}

function rollDemo() {
  const rows = [["Aziza Rahimova", "present"], ["Bekzod Aliyev", "late"], ["Dilnoza Karimova", "absent"], ["Laziz Umarov", "present"]];
  return `
    <ul class="people">
      ${rows.map(([name, mark]) => `<li class="person"><span class="person-open"><b>${name}</b></span><span class="tag ${mark}">${t(mark)}</span></li>`).join("")}
    </ul>`;
}

function payDemo() {
  const waiting = debtors.filter((debtor) => !debtor.paid).length;
  const total = PRICE * students.length;
  const collected = total - PRICE * waiting;
  return `
    <div class="money">
      <b>${money(collected)}</b>
      <div class="meter"><i style="width:${(collected / total) * 100}%"></i></div>
      <p class="soft">${t("collected", { month: monthName(), sum: money(total) })}</p>
    </div>
    <ul class="people">
      ${debtors.map((debtor, index) => `
        <li class="person ${debtor.paid ? "crossed" : ""}">
          <span class="person-open"><b>${debtor.name}</b></span>
          ${debtor.paid ? `<span class="tag present">${t("paid")}</span>` : `<button type="button" class="button plain" data-demo-pay="${index}">${t("paid")}</button>`}
        </li>`).join("")}
    </ul>`;
}

function reportDemo() {
  const words = t("demoReport").split(" ").map((word, index) => `<span style="animation-delay:${index * 45}ms">${word}</span>`);
  return `<div class="bubble typed"><p>${words.join(" ")}</p><p class="soft">${t("demoSign")}</p></div>`;
}

const STEPS = [
  { tab: "tabGroup", title: "tourGroupTitle", text: "tourGroupText", demo: groupDemo },
  { tab: "tabRoll", title: "tourRollTitle", text: "tourRollText", demo: rollDemo },
  { tab: "tabPay", title: "tourPayTitle", text: "tourPayText", demo: payDemo },
  { tab: "tabReport", title: "tourReportTitle", text: "tourReportText", demo: reportDemo },
];

let step = 0;

function drawTabs() {
  $("tourTabs").innerHTML = `
    <div class="segments" role="group" aria-label="${t("tourTitle")}" style="--count:${STEPS.length};--active:${step}">
      ${STEPS.map((item, index) => `<button type="button" data-step="${index}" aria-pressed="${index === step}">${t(item.tab)}</button>`).join("")}
    </div>`;
}

function showStep(index) {
  step = index;
  const { title, text, demo } = STEPS[step];
  const last = step === STEPS.length - 1;

  $("tourTabs").firstElementChild.style.setProperty("--active", step);
  document.querySelectorAll("[data-step]").forEach((tab) => tab.setAttribute("aria-pressed", Number(tab.dataset.step) === step));
  $("tourStage").innerHTML = `
    <div class="tour-text">
      <h3>${t(title)}</h3>
      <p>${t(text)}</p>
      ${last ? `<a class="button" href="#/royxat">${t("signUp")}</a>` : `<button type="button" class="button plain" data-next>${t("next")}</button>`}
    </div>
    <div class="tour-demo" id="tourDemo">${demo()}</div>`;
}

function payInDemo(index) {
  const oldWidth = document.querySelector("#tourDemo .meter i").style.width;
  debtors[index].paid = true;
  $("tourDemo").innerHTML = payDemo();
  const bar = document.querySelector("#tourDemo .meter i");
  const newWidth = bar.style.width;
  bar.style.width = oldWidth;
  bar.getBoundingClientRect();
  bar.style.width = newWidth;
}

export function drawLanding(animate) {
  $("demoRoom").innerHTML = roomHTML(demoBoard(), students, marks);
  drawTabs();
  showStep(step);
  if (animate) enterRoom($("demoRoom"));
}

export function setupLanding() {
  $("toTour").onclick = () => $("tour").scrollIntoView();

  $("landing").addEventListener("click", (event) => {
    const seat = event.target.closest("[data-seat]");
    const tab = event.target.closest("[data-step]");
    const pay = event.target.closest("[data-demo-pay]");

    if (seat) {
      changeMark(seat, marks);
      $("demoCount").textContent = countMarks(students, marks);
    }
    if (tab) showStep(Number(tab.dataset.step));
    if (event.target.closest("[data-next]")) showStep(step + 1);
    if (pay) payInDemo(Number(pay.dataset.demoPay));
  });
}
