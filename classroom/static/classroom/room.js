import { esc } from "./helpers.js";
import { t } from "./i18n.js";

const NEXT_MARK = { present: "absent", absent: "late", late: "present" };
const calm = matchMedia("(prefers-reduced-motion: reduce)");

export const firstName = (student) => student.full_name.trim().split(/\s+/)[0];

const initials = (student) =>
  student.full_name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

export function countMarks(students, marks) {
  const count = (mark) => students.filter((student) => marks[student.id] === mark).length;
  const parts = [t("countPresent", { n: count("present") })];
  if (count("late")) parts.push(t("countLate", { n: count("late") }));
  if (count("absent")) parts.push(t("countAbsent", { n: count("absent") }));
  return parts.join(", ");
}

export function roomHTML(board, students, marks) {
  const seats = students
    .map((student) => {
      const mark = marks[student.id];
      return `
        <button class="seat ${mark}" data-seat="${student.id}">
          <span class="chair"><span class="kid tone-${student.id % 4}">${esc(initials(student))}</span></span>
          <span class="desk">${esc(firstName(student))}</span>
          <span class="mark">${t(mark)}</span>
        </button>`;
    })
    .join("");

  return `
    <div class="room glass">
      <div class="room-front">
        <div class="board">${board}</div>
        <div class="door"></div>
      </div>
      <div class="seats">${seats}</div>
    </div>`;
}

function walk(seat, leaving, delay = 0) {
  const kid = seat.querySelector(".kid");
  kid.getAnimations().forEach((animation) => animation.cancel());
  if (calm.matches) return;

  const door = seat.closest(".room").querySelector(".door");
  const from = kid.getBoundingClientRect();
  const to = door.getBoundingClientRect();
  if (!from.width) return;

  const x = to.left + to.width / 2 - from.left - from.width / 2;
  const y = to.top + to.height / 2 - from.top - from.height / 2;
  const path = [
    { transform: `translate(${x}px, ${y}px) scale(0.6)`, opacity: 0 },
    { transform: `translate(${x}px, ${y + 20}px) scale(1)`, opacity: 1, offset: 0.15 },
    { transform: `translate(${x}px, 0)`, opacity: 1, offset: 0.55 },
    { transform: "translate(0, 0)", opacity: 1 },
  ];

  door.classList.add("open");
  const animation = kid.animate(path, {
    duration: 850,
    delay,
    easing: "cubic-bezier(0.45, 0.05, 0.35, 1)",
    fill: "backwards",
    direction: leaving ? "reverse" : "normal",
  });
  clearTimeout(door.timer);
  door.timer = setTimeout(() => door.classList.remove("open"), delay + 850);
  return animation;
}

export function enterRoom(room) {
  room.querySelectorAll(".seat:not(.absent)").forEach((seat, index) => walk(seat, false, Math.min(index * 90, 1600)));
}

export function changeMark(seat, marks) {
  const mark = NEXT_MARK[marks[seat.dataset.seat]];
  marks[seat.dataset.seat] = mark;
  seat.className = `seat ${mark}`;
  seat.querySelector(".mark").textContent = t(mark);
  if (mark === "absent") walk(seat, true);
  if (mark === "late") walk(seat, false);
}
