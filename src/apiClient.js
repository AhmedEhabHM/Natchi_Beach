// src/apiClient.js
const API_BASE = (import.meta.env.VITE_API_BASE || "").replace(/\/+$/, "");

export function buildUrl(path) {
  if (!path) return API_BASE;
  if (/^https?:\/\//i.test(path) || path.startsWith("data:")) return path;
  return `${API_BASE}/${path.replace(/^\/+/, "")}`;
}

export async function apiFetch(path, options = {}) {
  const url = buildUrl(path);
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      accept: "application/json, text/plain;q=0.9",
      ...(options.headers || {}),
    },
    mode: "cors",
  });

  if (!res.ok) {
    let detail;
    try {
      detail = await res.json();
    } catch {
      detail = await res.text();
    }
    throw new Error(`HTTP ${res.status}: ${detail || res.statusText}`);
  }

  const ct = res.headers.get("content-type") || "";
  return ct.includes("application/json") ? res.json() : res.text();
}

// helpers
export function toAbsolute(urlOrPath) {
  try {
    return new URL(urlOrPath).href;
  } catch {
    return `${API_BASE}${urlOrPath.startsWith("/") ? "" : "/"}${urlOrPath}`;
  }
}

export const fmtSAR = (n) =>
  new Intl.NumberFormat("ar-EG", { style: "currency", currency: "SAR" }).format(
    Number(n || 0)
  );
