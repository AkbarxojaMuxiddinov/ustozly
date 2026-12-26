import { ApiError, login, publicPost } from "./api.js";
import { $, esc } from "./helpers.js";
import { t } from "./i18n.js";

const field = (name, label, attrs = "", hint = "") => `
  <label>${label}
    <input name="${name}" ${attrs}>
    ${hint ? `<small class="hint">${hint}</small>` : ""}
    <small class="field-error" data-error="${name}"></small>
  </label>`;

const passwordField = (label, autocomplete, meter) => `
  <label>${label}
    <span class="password">
      <input name="password" type="password" autocomplete="${autocomplete}" required>
      <button type="button" class="peek" data-peek aria-pressed="false">${t("show")}</button>
    </span>
    ${meter ? `<span class="strength" data-level="0"><i></i><i></i><i></i><i></i></span><small class="hint" id="strengthText">${t("passwordHint")}</small>` : ""}
    <small class="field-error" data-error="password"></small>
  </label>`;

const link = (mode, text) => `<button type="button" class="text-button" data-mode="${mode}">${t(text)}</button>`;

const MODES = {
  login: {
    title: "loginTitle",
    hash: "#/kirish",
    button: "signIn",
    fields: () =>
      field("username", t("loginField"), 'autocomplete="username" autocapitalize="none" spellcheck="false" required') +
      passwordField(t("password"), "current-password"),
    links: () => link("forgot", "forgotLink") + link("register", "registerLink"),
    submit: async (data) => {
      await login(data);
      return "done";
    },
  },
  register: {
    title: "registerTitle",
    hash: "#/royxat",
    button: "signUp",
    fields: () =>
      field("full_name", t("fullName"), 'autocomplete="name" maxlength="150" required', t("nameHint")) +
      field("email", "Email", 'type="email" autocomplete="email" autocapitalize="none" required', t("emailHint")) +
      field("username", t("username"), 'autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30" required', t("usernameHint")) +
      passwordField(t("password"), "new-password", true),
    links: () => link("login", "loginLink"),
    submit: async (data) => {
      await publicPost("/api/auth/register/", data);
      await login({ username: data.username, password: data.password });
      return "done";
    },
  },
  forgot: {
    title: "forgotTitle",
    button: "sendLink",
    intro: "forgotIntro",
    fields: () => field("email", "Email", 'type="email" autocomplete="email" autocapitalize="none" required'),
    links: () => link("login", "backToLogin"),
    submit: async (data) => {
      const result = await publicPost("/api/auth/password-reset/", data);
      showAuth("login", result.detail);
    },
  },
  reset: {
    title: "resetTitle",
    button: "savePassword",
    intro: "resetIntro",
    fields: () => passwordField(t("newPassword"), "new-password", true),
    links: () => link("forgot", "newLink") + link("login", "backToLogin"),
    submit: async (data) => {
      const result = await publicPost("/api/auth/password-reset/confirm/", { ...resetLink, ...data });
      history.replaceState(null, "", "#/kirish");
      showAuth("login", result.detail);
    },
  },
};

let current = "login";
let resetLink = null;
let onDone = () => {};

export function readResetLink() {
  const match = location.hash.match(/^#\/parol\/([\w-]+)\/([\w-]+)$/);
  resetLink = match ? { uid: match[1], token: match[2] } : null;
  return Boolean(resetLink);
}

export function setupAuth(done) {
  onDone = done;
  $("authBox").addEventListener("click", onClick);
  $("authBox").addEventListener("input", onInput);
  $("authBox").addEventListener("submit", onSubmit);
  $("authBox").addEventListener("focusin", moveEyes);
  $("authBox").addEventListener("focusout", moveEyes);
}

export function showAuth(mode = "login", notice = "") {
  current = mode;
  const config = MODES[mode];
  $("authBox").innerHTML = `
    <form class="auth-form" novalidate>
      <h1>${t(config.title)}</h1>
      ${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ""}
      ${config.intro ? `<p class="soft">${t(config.intro)}</p>` : ""}
      ${config.fields()}
      <p class="error" id="authError" role="alert"></p>
      <button class="button" id="authSubmit">${t(config.button)}</button>
      <div class="auth-links">${config.links()}</div>
    </form>`;
}

export function translateAuth() {
  const typed = Object.fromEntries(new FormData($("authBox").querySelector("form")));
  showAuth(current);
  Object.entries(typed).forEach(([name, value]) => ($("authBox").querySelector(`[name="${name}"]`).value = value));
}

function moveEyes(event) {
  const typingPassword = event.type === "focusin" && event.target.name === "password";
  const bot = $("authBot").firstElementChild;
  bot.classList.toggle("shy", typingPassword && event.target.type === "password");
  bot.classList.toggle("peeking", typingPassword && event.target.type === "text");
}

export function focusAuth() {
  $("authBox").querySelector("input")?.focus();
}

function passwordLevel(password) {
  if (!password) return 0;
  let level = 0;
  if (password.length >= 8) level += 1;
  if (password.length >= 12) level += 1;
  if (/[a-zA-Z]/.test(password) && /\d/.test(password)) level += 1;
  if (/[^a-zA-Z0-9]/.test(password) || (/[a-z]/.test(password) && /[A-Z]/.test(password))) level += 1;
  return password.length < 8 ? Math.min(level, 1) : Math.max(level, 1);
}

function onInput(event) {
  const input = event.target;
  input.closest("label")?.querySelector(".field-error")?.replaceChildren();
  input.removeAttribute("aria-invalid");

  if (input.name === "username" && current === "register") {
    input.value = input.value.toLowerCase().replace(/\s/g, "");
  }

  const meter = $("authBox").querySelector(".strength");
  if (input.name === "password" && meter) {
    const level = passwordLevel(input.value);
    meter.dataset.level = level;
    $("strengthText").textContent = input.value ? t(`strength${level}`) : t("passwordHint");
  }
}

function onClick(event) {
  const peek = event.target.closest("[data-peek]");
  if (peek) {
    const input = peek.previousElementSibling;
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    peek.textContent = t(show ? "hide" : "show");
    peek.setAttribute("aria-pressed", show);
    input.focus();
    moveEyes({ type: "focusin", target: input });
    return;
  }

  const modeLink = event.target.closest("[data-mode]");
  if (modeLink) {
    const { mode } = modeLink.dataset;
    if (MODES[mode].hash) history.replaceState(null, "", MODES[mode].hash);
    showAuth(mode);
    focusAuth();
  }
}

function showErrors(error) {
  const form = $("authBox").querySelector("form");
  let shown = false;

  Object.entries(error.fields).forEach(([name, messages]) => {
    const slot = form.querySelector(`[data-error="${name}"]`);
    if (!slot) return;
    slot.textContent = [].concat(messages).join(" ");
    form.querySelector(`[name="${name}"]`)?.setAttribute("aria-invalid", "true");
    shown = true;
  });

  if (!shown) $("authError").textContent = error.message;
  form.querySelector("[aria-invalid]")?.focus();
}

function checkFilled(form) {
  const empty = [...form.querySelectorAll("input[required]")].filter((input) => !input.value.trim());
  empty.forEach((input) => {
    input.setAttribute("aria-invalid", "true");
    input.closest("label").querySelector(".field-error").textContent = t("fillField");
  });
  empty[0]?.focus();
  return empty.length === 0;
}

async function onSubmit(event) {
  event.preventDefault();
  const form = event.target;
  $("authError").textContent = "";
  form.querySelectorAll(".field-error").forEach((slot) => slot.replaceChildren());
  if (!checkFilled(form)) return;

  const button = $("authSubmit");
  button.disabled = true;
  try {
    const result = await MODES[current].submit(Object.fromEntries(new FormData(form)));
    if (result === "done") {
      showAuth("login");
      onDone();
    }
  } catch (error) {
    if (error instanceof ApiError) showErrors(error);
    else $("authError").textContent = error.message;
  } finally {
    if (button.isConnected) button.disabled = false;
  }
}
