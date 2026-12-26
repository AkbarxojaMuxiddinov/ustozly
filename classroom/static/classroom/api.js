import { getLang, t } from "./i18n.js";

let access = localStorage.getItem("access");
let refresh = localStorage.getItem("refresh");
let refreshing = null;

export class ApiError extends Error {
  constructor(data, status) {
    super(firstError(data));
    this.fields = data && typeof data === "object" && !Array.isArray(data) ? data : {};
    this.status = status;
  }
}

export const isLoggedIn = () => Boolean(access);

export function forgetTokens() {
  access = refresh = null;
  localStorage.removeItem("access");
  localStorage.removeItem("refresh");
}

function saveTokens(tokens) {
  access = tokens.access;
  localStorage.setItem("access", access);
  if (tokens.refresh) {
    refresh = tokens.refresh;
    localStorage.setItem("refresh", refresh);
  }
}

function firstError(data) {
  if (Array.isArray(data)) return firstError(data[0]);
  if (data && typeof data === "object") return firstError(data.detail ?? Object.values(data)[0]);
  return data ? String(data) : t("serverError");
}

async function send(path, method, body, token) {
  const headers = { "Content-Type": "application/json", "Accept-Language": getLang() };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(path, { method, headers, body: body && JSON.stringify(body) });
  } catch {
    throw new Error(t("noConnection"));
  }

  const data = await response.json().catch(() => null);
  return { response, data };
}

async function renewAccess() {
  const { response, data } = await send("/api/auth/refresh/", "POST", { refresh });
  if (response.ok) saveTokens(data);
  return response.ok;
}

export async function api(path, method = "GET", body) {
  let result = await send(path, method, body, access);

  if (result.response.status === 401 && refresh) {
    refreshing ??= renewAccess().finally(() => (refreshing = null));
    if (await refreshing) result = await send(path, method, body, access);
  }

  if (result.response.status === 401) {
    forgetTokens();
    window.dispatchEvent(new Event("logged-out"));
    throw new Error(t("sessionEnded"));
  }

  if (!result.response.ok) throw new ApiError(result.data, result.response.status);
  return result.data;
}

export async function publicPost(path, body) {
  const { response, data } = await send(path, "POST", body);
  if (!response.ok) throw new ApiError(data, response.status);
  return data;
}

export async function startDemo() {
  saveTokens(await publicPost("/api/auth/demo/", {}));
}

export async function login(form) {
  saveTokens(await publicPost("/api/auth/login/", form));
}
