import { api, forgetTokens, isLoggedIn, startDemo } from "./api.js";
import { focusAuth, readResetLink, setupAuth, showAuth, translateAuth } from "./auth.js";
import { botHTML } from "./bot.js";
import { $, DAYS, closeSheet, dayName, esc, fromISO, groupDays, isToday, isoDate, money, monthName, openSheet, toast, todayISO, todayText } from "./helpers.js";
import { t } from "./i18n.js";
import { drawLanding, setupLanding } from "./landing.js";
import { setupPrefs } from "./prefs.js";
import { changeMark, countMarks, enterRoom, roomHTML } from "./room.js";

const state = { me: null, dashboard: null, groups: [], students: [], roll: null, paidPercent: 0 };

const findGroup = (id) => state.groups.find((group) => group.id === Number(id));
const findStudent = (id) => state.students.find((student) => student.id === Number(id));
const studentsOf = (groupId) => state.students.filter((student) => student.group === groupId);
const activeOf = (groupId) => studentsOf(groupId).filter((student) => student.status === "active");
const debtOf = (id) => state.dashboard.debtors.find((debtor) => debtor.id === Number(id))?.debt || 0;

async function loadData() {
  [state.me, state.dashboard, state.groups, state.students] = await Promise.all([
    api("/api/auth/me/"),
    api("/api/dashboard/"),
    api("/api/groups/"),
    api("/api/students/"),
  ]);
}

async function refresh() {
  await loadData();
  await render();
}

function greeting() {
  const hour = new Date().getHours();
  return t(hour < 11 ? "morning" : hour < 18 ? "day" : "evening");
}

const teacherName = () => state.me.full_name.split(" ")[0] || state.me.username;

function openGuest(page) {
  if ($("sheet").open) closeSheet();
  state.roll = null;
  $("app").hidden = true;
  $("guest").hidden = false;
  $("landing").hidden = page !== "landing";
  $("auth").hidden = page !== "auth";
  scrollTo(0, 0);
}

function showLanding() {
  openGuest("landing");
  drawLanding(true);
}

function openAuth(mode, notice) {
  openGuest("auth");
  showAuth(mode, notice);
}

function route() {
  const page = (location.hash || "#/").split("/")[1];
  if (readResetLink()) {
    forgetTokens();
    openAuth("reset");
    focusAuth();
  } else if (isLoggedIn()) {
    if ($("app").hidden) showApp();
    else render().catch((error) => toast(error.message));
  } else if (page === "royxat") {
    openAuth("register");
  } else if (page) {
    openAuth("login");
  } else {
    showLanding();
  }
}

async function showApp() {
  if (/^#\/(kirish|royxat|parol)/.test(location.hash)) history.replaceState(null, "", "#/");
  $("guest").hidden = true;
  $("app").hidden = false;
  $("screen").innerHTML = "";
  try {
    await refresh();
  } catch (error) {
    $("screen").innerHTML = `
      <div class="empty">
        <p>${esc(error.message)}</p>
        <button class="button" data-action="reload">${t("reload")}</button>
      </div>`;
  }
}

function miniRoom(group) {
  const seats = Math.min(group.student_count, 15);
  const size = Math.max(10, Math.ceil(seats / 5) * 5);
  return `<div class="mini" aria-hidden="true">${Array.from({ length: size }, (_, i) => `<i class="${i < seats ? "" : "free"}"></i>`).join("")}</div>`;
}

function groupCard(group, quiet) {
  return `
    <a class="class-card ${quiet ? "quiet" : ""}" href="#/guruh/${group.id}">
      <div>
        <b>${esc(group.name)}</b>
        <span>${esc(group.subject)}, ${t("studentCount", { n: group.student_count })}</span><br>
        <span>${esc(groupDays(group).map(dayName).join(", ") || t("noDays"))}</span>
      </div>
      ${miniRoom(group)}
    </a>`;
}

function debtorRow(debtor) {
  return `
    <li class="person with-button" data-row="${debtor.id}">
      <button class="person-open" data-action="open-student" data-id="${debtor.id}">
        <b>${esc(debtor.full_name)}</b>
        <span>${esc(debtor.group)}</span>
      </button>
      <span class="debt">${money(debtor.debt)}</span>
      <button class="button plain" data-action="pay-all" data-id="${debtor.id}">${t("paid")}</button>
    </li>`;
}

function meterHTML() {
  const { collected_income: collected, expected_income: expected } = state.dashboard;
  return `
    <div class="money">
      <b>${money(collected)}</b>
      <div class="meter"><i style="width:${state.paidPercent}%"></i></div>
      <p class="soft">${expected ? t("collected", { month: monthName(), sum: money(expected) }) : t("noIncome")}</p>
    </div>`;
}

function fillMeter() {
  const bar = document.querySelector(".meter i");
  if (!bar) return;
  const { collected_income: collected, expected_income: expected } = state.dashboard;
  state.paidPercent = expected ? Math.min(100, (collected / expected) * 100) : 0;
  bar.getBoundingClientRect();
  bar.style.width = `${state.paidPercent}%`;
}

const emptyBox = (text, title = "", extra = "") => `
  <div class="empty glass">
    ${botHTML()}
    ${title ? `<h2>${title}</h2>` : ""}
    <p>${text}</p>
    ${extra}
  </div>`;

const noGroups = () =>
  emptyBox(t("firstGroupText"), t("firstGroupTitle"), `<button class="button" data-action="new-group">${t("openGroup")}</button>`);

const classList = (title, groups, quiet) => `
  <section class="section">
    <h2>${title}</h2>
    <div class="class-list">${groups.map((group) => groupCard(group, quiet)).join("")}</div>
  </section>`;

function todayScreen() {
  const lessons = state.groups.filter(isToday);
  const others = state.groups.filter((group) => !isToday(group));
  const { debtors, attendance_rate_30d: rate } = state.dashboard;

  let classes = noGroups();
  if (state.groups.length) {
    classes = lessons.length ? classList(t("todayLessons"), lessons) : `<p class="panel glass">${t("noLessons")}</p>`;
    if (others.length) classes += classList(t("otherGroups"), others.slice(0, 3), true);
  }

  return `
    <div class="intro">
      <div>
        <h1>${greeting()}, <span class="accent">${esc(teacherName())}</span></h1>
        <p class="lead">${todayText()}</p>
      </div>
      ${botHTML("happy")}
    </div>
    <div class="today">
      <div>${classes}</div>
      <aside class="panel glass">
        ${meterHTML()}
        <div class="fact">
          ${rate === null ? `<p class="soft">${t("noRate")}</p>` : `<p class="soft">${t("rate")}</p><strong>${rate}%</strong>`}
        </div>
        ${debtors.length ? `<a class="button plain" href="#/tolovlar">${t("debtorsLink", { n: debtors.length })}</a>` : ""}
      </aside>
    </div>`;
}

function groupsScreen() {
  if (!state.groups.length) return `<div class="screen-head"><h1>${t("groups")}</h1></div>${noGroups()}`;
  return `
    <div class="screen-head">
      <h1>${t("groups")}</h1>
      <button class="button" data-action="new-group">${t("openGroup")}</button>
    </div>
    <div class="groups-grid">${state.groups.map((group) => groupCard(group, !isToday(group))).join("")}</div>`;
}

function paymentsScreen() {
  const { debtors, active_students: count } = state.dashboard;
  let list = emptyBox(t("noStudentsYet"));
  if (count) list = emptyBox(t("allPaidText"), t("allPaidTitle"));
  if (debtors.length) list = `<ul class="people glass">${debtors.map(debtorRow).join("")}</ul>`;

  return `
    <div class="screen-head"><h1>${t("payments")}</h1></div>
    <div class="panel glass">${meterHTML()}</div>
    <section class="section">${debtors.length ? `<h2>${t("debtorsTitle")}</h2>` : ""}${list}</section>`;
}

function pickDay(text) {
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(text || "") && isoDate(fromISO(text)) === text;
  return valid && text < todayISO() ? text : todayISO();
}

const byStudent = (records, field) => Object.fromEntries(records.map((record) => [record.student, record[field]]));

const HOMEWORK_MARKS = { true: "hwDone", false: "hwNotDone", null: "hwUnchecked" };
const NEXT_CHECK = { null: true, true: false, false: null };

async function openRoll(groupId, day) {
  if (state.roll?.groupId !== groupId || state.roll.date !== day) {
    const lessons = await api(`/api/lessons/?group=${groupId}`);
    const lesson = lessons.find((item) => item.date === day);
    const previous = lessons.find((item) => item.date < day && item.homework);
    const saved = lesson ? await api(`/api/lessons/${lesson.id}/attendance/`) : [];
    const checked = previous ? await api(`/api/lessons/${previous.id}/attendance/`) : [];
    state.roll = {
      groupId,
      date: day,
      lessonId: lesson?.id,
      topic: lesson?.topic || "",
      homework: lesson?.homework || "",
      marks: byStudent(saved, "status"),
      notes: byStudent(saved, "homework_note"),
      done: byStudent(saved, "homework_done"),
      previous,
      checked,
      saved: saved.length > 0,
    };
  }
  activeOf(groupId).forEach((student) => {
    if (state.roll.marks[student.id]) return;
    state.roll.marks[student.id] = "present";
    state.roll.saved = false;
  });
}

function rollSummary() {
  const { groupId, marks, saved } = state.roll;
  return `<b>${countMarks(activeOf(groupId), marks)}</b><span class="soft">${t(saved ? "saved" : "notSaved")}</span>`;
}

function touchRoll() {
  state.roll.saved = false;
  $("rollSummary").innerHTML = rollSummary();
}

function studentRow(student) {
  const debt = debtOf(student.id);
  let note = t("paidThisMonth");
  if (student.status === "stopped") note = t("stopped");
  else if (debt) note = t("hasDebt");
  return `
    <li class="person ${student.status}">
      <button class="person-open" data-action="open-student" data-id="${student.id}">
        <b>${esc(student.full_name)}</b>
        <span>${note}</span>
      </button>
      ${debt ? `<span class="debt">${money(debt)}</span>` : ""}
    </li>`;
}

function groupScreen(group) {
  const students = studentsOf(group.id);
  const active = activeOf(group.id);
  const board = `
    <h1>${esc(group.name)}</h1>
    <p>${esc(group.subject)}, ${todayText(fromISO(state.roll.date)).toLowerCase()}</p>
    <label class="day-pick">${t("lessonDate")}<input type="date" id="rollDay" data-group="${group.id}" max="${todayISO()}" value="${state.roll.date}"></label>
    ${active.length ? `
      <input id="topic" maxlength="200" aria-label="${t("topic")}" placeholder="${t("topicHint")}" value="${esc(state.roll.topic)}">
      <textarea id="homework" class="homework" rows="2" maxlength="1000" aria-label="${t("homework")}" placeholder="${t("homeworkHint")}">${esc(state.roll.homework)}</textarea>` : ""}`;

  const roll = active.length
    ? `<div class="roll-bar glass"><div id="rollSummary">${rollSummary()}</div><button class="button" data-action="save-roll">${t("save")}</button></div>`
    : "";

  return `
    ${roomHTML(board, active, state.roll.marks)}
    ${roll}
    ${active.length ? homeworkSection(active) : ""}
    <section class="section">
      <div class="group-tools">
        <h2>${t("students")}</h2>
        <button class="button" data-action="new-student" data-id="${group.id}">${t("addStudent")}</button>
      </div>
      ${students.length ? `<ul class="people glass">${students.map(studentRow).join("")}</ul>` : emptyBox(t("emptyRoom"))}
      <button class="text-button" data-action="edit-group" data-id="${group.id}">${t("editGroup")}</button>
    </section>`;
}

function checkButton(record) {
  const mark = record.homework_done;
  return `
    <li class="person">
      <span class="person-open"><b>${esc(record.student_name)}</b></span>
      <button type="button" class="tag hw-${mark}" data-action="hw-check" data-id="${record.student}">${t(HOMEWORK_MARKS[mark])}</button>
    </li>`;
}

function homeworkSection(active) {
  const { previous, checked, notes } = state.roll;
  const check = previous ? `
    <div class="panel glass">
      <h2>${t("prevHomework")}</h2>
      <p class="soft">${todayText(fromISO(previous.date))}: ${esc(previous.homework)}</p>
      <ul class="people checks">${checked.map(checkButton).join("")}</ul>
    </div>` : "";

  const personal = `
    <details class="panel glass personal">
      <summary>${t("personalHomework")}</summary>
      <p class="soft">${t("personalHint")}</p>
      ${active.map((student) => `<label>${esc(student.full_name)}<input data-note="${student.id}" maxlength="500" value="${esc(notes[student.id])}"></label>`).join("")}
    </details>`;

  return `<section class="section homework-grid">${check}${personal}</section>`;
}

let shownHash = null;

async function render() {
  if (!isLoggedIn() || !state.dashboard) return;
  const hash = location.hash || "#/";
  const [, page, id, day] = hash.split("/");
  const group = page === "guruh" && findGroup(id);
  const isNew = hash !== shownHash;
  let html;

  if (group) {
    await openRoll(group.id, pickDay(day));
    if ((location.hash || "#/") !== hash) return;
    html = groupScreen(group);
  } else if (page === "guruhlar" || page === "guruh") {
    html = groupsScreen();
  } else if (page === "tolovlar") {
    html = paymentsScreen();
  } else {
    html = todayScreen();
  }

  $("screen").innerHTML = html;
  $("demoBar").hidden = !state.me.is_demo;
  fillMeter();
  shownHash = hash;

  const tab = page === "tolovlar" ? "payments" : page ? "groups" : "today";
  document.querySelectorAll("[data-tab]").forEach((link) => {
    if (link.dataset.tab === tab) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });

  if (isNew) {
    scrollTo(0, 0);
    $("screen").focus({ preventScroll: true });
    if (group) enterRoom($("screen"));
  }
}

function groupSheet(group) {
  const chosen = group ? groupDays(group) : [];
  openSheet(t(group ? "editGroup" : "newGroup"), `
    <form class="form" data-form="group" data-id="${group?.id || ""}">
      <label>${t("groupName")}<input name="name" maxlength="100" placeholder="IELTS 1" value="${esc(group?.name)}" required></label>
      <label>${t("subject")}<input name="subject" maxlength="100" placeholder="${t("demoSubject")}" value="${esc(group?.subject)}" required></label>
      <label>${t("price")}<input name="monthly_price" type="number" inputmode="numeric" min="0" max="2000000000" placeholder="500000" value="${group?.monthly_price ?? ""}" required></label>
      <fieldset class="days">
        <legend>${t("lessonDays")}</legend>
        ${DAYS.map((day) => `<label><input type="checkbox" name="day" value="${day}" ${chosen.includes(day) ? "checked" : ""}><span>${dayName(day)}</span></label>`).join("")}
      </fieldset>
      <button class="button">${t(group ? "save" : "openGroup")}</button>
    </form>`);
}

function newStudentSheet(groupId) {
  openSheet(t("newStudent"), `
    <form class="form" data-form="student" data-id="${groupId}">
      <label>${t("fullName")}<input name="full_name" maxlength="150" autocomplete="off" required></label>
      <label>${t("studentPhone")}<input name="phone" type="tel" maxlength="20" autocomplete="off" placeholder="+998"></label>
      <label>${t("parentPhone")}<input name="parent_phone" type="tel" maxlength="20" autocomplete="off" placeholder="+998"></label>
      ${joinedField(todayISO())}
      <button class="button">${t("addStudent")}</button>
    </form>`);
}

const joinedField = (value) => `
  <label>${t("joinedAt")}
    <input name="joined_at" type="date" max="${todayISO()}" value="${value}" required>
    <small class="hint">${t("joinedHint")}</small>
  </label>`;

function editStudentSheet(student) {
  openSheet(t("editStudent"), `
    <form class="form" data-form="edit-student" data-id="${student.id}">
      <label>${t("fullName")}<input name="full_name" maxlength="150" autocomplete="off" value="${esc(student.full_name)}" required></label>
      <label>${t("studentPhone")}<input name="phone" type="tel" maxlength="20" autocomplete="off" placeholder="+998" value="${esc(student.phone)}"></label>
      <label>${t("parentPhone")}<input name="parent_phone" type="tel" maxlength="20" autocomplete="off" placeholder="+998" value="${esc(student.parent_phone)}"></label>
      ${joinedField(student.joined_at)}
      <button class="button">${t("save")}</button>
    </form>`);
}

function paymentRow(payment) {
  const paidOn = todayText(new Date(payment.paid_at));
  return `
    <li class="person">
      <span class="person-open"><b>${money(payment.amount)}</b><span>${paidOn}</span></span>
      <button class="text-button" data-action="delete-payment" data-id="${payment.id}" data-student="${payment.student}">${t("undo")}</button>
    </li>`;
}

function phoneLine(title, phone) {
  const number = phone ? `<a href="tel:${esc(phone.replace(/[^+\d]/g, ""))}">${esc(phone)}</a>` : `<span class="soft">${t("noPhone")}</span>`;
  return `<div class="contact"><span>${title}</span>${number}</div>`;
}

async function studentSheet(student) {
  const payments = await api(`/api/payments/?student=${student.id}`);
  const debt = debtOf(student.id);
  const active = student.status === "active";
  openSheet(student.full_name, `
    ${phoneLine(t("student"), student.phone)}
    ${phoneLine(t("parent"), student.parent_phone)}
    ${debt ? `
      <form class="pay-form" data-form="payment" data-id="${student.id}">
        <label>${t("payLabel", { sum: money(debt) })}<input name="amount" type="number" inputmode="numeric" min="1" max="${debt}" value="${debt}" required></label>
        <button class="button plain">${t("writePayment")}</button>
      </form>` : ""}
    ${payments.length ? `<h3 class="sheet-title">${t("paymentHistory")}</h3><ul class="people history">${payments.slice(0, 12).map(paymentRow).join("")}</ul>` : ""}
    <div class="sheet-actions">
      ${active ? `<button class="button" data-action="report" data-id="${student.id}">${t("writeReport")}</button>` : ""}
      <button class="button plain" data-action="edit-student" data-id="${student.id}">${t("editStudent")}</button>
      <button class="text-button" data-action="toggle-student" data-id="${student.id}">${t(active ? "stopStudent" : "returnStudent")}</button>
    </div>`);
}

async function reportSheet(student) {
  openSheet(t("reportTitle"), `
    <div class="writing" id="writing">
      ${botHTML("thinking")}
      <p>${t("reportWriting")}</p>
    </div>`);

  const showing = () => $("sheet").open && $("writing");
  try {
    const data = await api(`/api/students/${student.id}/report/`, "POST");
    if (!showing()) return;
    openSheet(t("reportTitle"), `
      <div class="form">
        <label>${esc(t("reportAbout", { name: student.full_name }))}<textarea id="reportText" class="report-text"></textarea></label>
        <p class="soft">${t("reportCheck")}</p>
        <button class="button" data-action="copy-report">${t("copy")}</button>
        ${navigator.share ? `<button class="button plain" data-action="share-report">${t("share")}</button>` : ""}
      </div>`);
    $("reportText").value = data.report;
  } catch (error) {
    if (!showing()) return;
    openSheet(t("reportFailed"), `
      <p>${esc(error.message)}</p>
      <div class="sheet-actions"><button class="button" data-action="report" data-id="${student.id}">${t("rewrite")}</button></div>`);
  }
}

const pay = (studentId, amount) =>
  api("/api/payments/", "POST", { student: Number(studentId), amount: Number(amount), month: todayISO() });

async function saveRoll() {
  const roll = state.roll;
  const lessonData = { topic: roll.topic.trim(), homework: roll.homework.trim() };
  const items = activeOf(roll.groupId).map((student) => ({
    student: student.id,
    status: roll.marks[student.id],
    homework_note: (roll.notes[student.id] || "").trim(),
    homework_done: roll.done[student.id] ?? null,
  }));

  if (roll.lessonId) {
    await api(`/api/lessons/${roll.lessonId}/`, "PATCH", lessonData);
  } else {
    const lesson = await api("/api/lessons/", "POST", { group: roll.groupId, date: roll.date, ...lessonData });
    roll.lessonId = lesson.id;
  }
  await api(`/api/lessons/${roll.lessonId}/attendance/`, "POST", { items });

  if (roll.previous) {
    const checks = roll.checked.map(({ student, status, homework_note, homework_done }) => ({ student, status, homework_note, homework_done }));
    await api(`/api/lessons/${roll.previous.id}/attendance/`, "POST", { items: checks });
  }
  roll.saved = true;
  toast(t("rollSaved"));
  await refresh();
}

const actions = {
  "close-sheet": closeSheet,
  reload: showApp,
  "new-group": () => groupSheet(),
  "edit-group": ({ id }) => groupSheet(findGroup(id)),
  "new-student": ({ id }) => newStudentSheet(id),
  "open-student": ({ id }) => studentSheet(findStudent(id)),
  "edit-student": ({ id }) => editStudentSheet(findStudent(id)),

  async "delete-payment"({ id, student }) {
    if (!confirm(t("undoAsk"))) return;
    await api(`/api/payments/${id}/`, "DELETE");
    toast(t("paymentUndone"));
    await refresh();
    await studentSheet(findStudent(student));
  },
  "save-roll": saveRoll,

  "hw-check"({ id }) {
    const record = state.roll.checked.find((item) => item.student === Number(id));
    record.homework_done = NEXT_CHECK[record.homework_done];
    document.querySelector(`[data-action="hw-check"][data-id="${id}"]`).outerHTML = checkButton(record).match(/<button[\s\S]*<\/button>/)[0];
    touchRoll();
  },

  async "start-demo"() {
    await startDemo();
    await showApp();
  },

  async "leave-demo"() {
    forgetTokens();
    location.hash = "#/royxat";
  },
  report: ({ id }) => reportSheet(findStudent(id)),

  async "pay-all"({ id }) {
    await pay(id, debtOf(id));
    toast(t("paymentSaved"));
    document.querySelector(`[data-row="${id}"]`)?.classList.add("paid");
    await new Promise((done) => setTimeout(done, 850));
    await refresh();
  },

  async "toggle-student"({ id }) {
    const status = findStudent(id).status === "active" ? "stopped" : "active";
    await api(`/api/students/${id}/`, "PATCH", { status });
    closeSheet();
    toast(t(status === "active" ? "studentReturned" : "studentStopped"));
    await refresh();
  },

  async "copy-report"() {
    await navigator.clipboard.writeText($("reportText").value);
    toast(t("copied"));
  },

  async "share-report"() {
    await navigator.share({ text: $("reportText").value }).catch(() => {});
  },
};

const forms = {
  async group(data, id) {
    const body = {
      name: data.get("name"),
      subject: data.get("subject"),
      monthly_price: Number(data.get("monthly_price")),
      lesson_days: data.getAll("day").join("-"),
    };
    const group = await api(id ? `/api/groups/${id}/` : "/api/groups/", id ? "PATCH" : "POST", body);
    closeSheet();
    toast(t(id ? "groupSaved" : "groupOpened"));
    await loadData();
    if (id) await render();
    else location.hash = `#/guruh/${group.id}`;
  },

  async student(data, id) {
    const student = await api("/api/students/", "POST", { ...Object.fromEntries(data), group: Number(id) });
    closeSheet();
    toast(t("studentAdded"));
    await refresh();
    const seat = document.querySelector(`[data-seat="${student.id}"]`);
    if (seat) {
      seat.scrollIntoView({ block: "center" });
      enterRoom({ querySelectorAll: () => [seat] });
    }
  },

  async "edit-student"(data, id) {
    await api(`/api/students/${id}/`, "PATCH", Object.fromEntries(data));
    toast(t("studentSaved"));
    await refresh();
    await studentSheet(findStudent(id));
  },

  async payment(data, id) {
    await pay(id, data.get("amount"));
    closeSheet();
    toast(t("paymentSaved"));
    await refresh();
  },
};

async function guard(button, task) {
  button.disabled = true;
  try {
    await task();
  } catch (error) {
    toast(error.message);
  } finally {
    button.disabled = false;
  }
}

document.addEventListener("click", (event) => {
  const seat = event.target.closest("[data-seat]");
  if (seat && $("screen").contains(seat)) {
    changeMark(seat, state.roll.marks);
    touchRoll();
    return;
  }

  const button = event.target.closest("[data-action]");
  if (button) guard(button, () => actions[button.dataset.action](button.dataset));
  if (event.target === $("sheet")) closeSheet();
});

document.addEventListener("submit", (event) => {
  const form = event.target.closest("[data-form]");
  if (!form) return;
  event.preventDefault();
  const data = new FormData(form);
  guard(form.querySelector(".button"), () => forms[form.dataset.form](data, form.dataset.id));
});

document.addEventListener("change", (event) => {
  if (event.target.id !== "rollDay" || !event.target.value) return;
  location.hash = `#/guruh/${event.target.dataset.group}/${pickDay(event.target.value)}`;
});

document.addEventListener("input", (event) => {
  const field = event.target;
  if (!$("screen").contains(field) || !state.roll) return;
  if (field.id === "topic") state.roll.topic = field.value;
  else if (field.id === "homework") state.roll.homework = field.value;
  else if (field.dataset.note) state.roll.notes[field.dataset.note] = field.value;
  else return;
  touchRoll();
});

setupPrefs();
setupLanding();
setupAuth(() => {
  shownHash = null;
  showApp();
});
document.querySelectorAll("[data-bot]").forEach((box) => (box.innerHTML = botHTML()));

$("logout").onclick = () => {
  forgetTokens();
  history.replaceState(null, "", "#/");
  showLanding();
};

window.addEventListener("logged-out", () => openAuth("login", t("sessionEnded")));
window.addEventListener("hashchange", route);
window.addEventListener("language", () => {
  if (!$("app").hidden) render();
  else if ($("auth").hidden) drawLanding(false);
  else translateAuth();
});

route();
