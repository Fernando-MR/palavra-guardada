import DOMPurify from "dompurify";

export const MAX_MESSAGES = 3;
export const MAX_CHARS = 10000;
export const MAX_TITLE = 80;
export const MAX_TESTAMENT = 500;
export const TERMS_VERSION = "beta-1";

const ALLOWED_TAGS = ["p", "br", "strong", "b", "em", "i", "u"];

/** Mantém só parágrafos, quebras, negrito, itálico e sublinhado. Remove scripts, links e atributos. */
export function sanitizeMessageHtml(html: string): string {
  return DOMPurify.sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR: [], KEEP_CONTENT: true });
}

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

/** Telefone brasileiro com DDD: 10 dígitos (fixo) ou 11 começando com 9 (celular). */
export function isValidBrPhone(value: string): boolean {
  const d = onlyDigits(value).replace(/^55(?=\d{10,11}$)/, "");
  if (!/^[1-9]{2}/.test(d)) return false;
  if (d.length === 11) return d[2] === "9";
  return d.length === 10 && /[2-5]/.test(d[2]);
}

export function formatBrPhone(value: string): string {
  const d = onlyDigits(value).replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return value.trim();
}

export function isValidEmail(value: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim()) && value.trim().length <= 254;
}
