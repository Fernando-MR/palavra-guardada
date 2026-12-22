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

/** Provedores comuns no Brasil. Um domínio desta lista nunca gera aviso. */
const KNOWN_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "hotmail.com.br",
  "outlook.com",
  "outlook.com.br",
  "live.com",
  "msn.com",
  "yahoo.com",
  "yahoo.com.br",
  "ymail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "uol.com.br",
  "bol.com.br",
  "terra.com.br",
  "ig.com.br",
  "globo.com",
  "globomail.com",
  "r7.com",
  "zipmail.com.br",
  "aol.com",
  "mail.com",
  "gmx.com",
  "proton.me",
  "protonmail.com",
  // fora do Brasil (Portugal, Espanha, Argentina e outros)
  "hotmail.es",
  "hotmail.fr",
  "hotmail.it",
  "hotmail.co.uk",
  "hotmail.com.ar",
  "outlook.es",
  "outlook.pt",
  "live.com.pt",
  "live.com.ar",
  "yahoo.es",
  "yahoo.com.ar",
  "yahoo.co.uk",
  "sapo.pt",
];

/** Erros que a distância de letras não pega bem. */
const DOMAIN_FIXES: Record<string, string> = {
  "gmail.com.br": "gmail.com",
  "gmail.br": "gmail.com",
  "gmail": "gmail.com",
  "hotmail": "hotmail.com",
  "outlook": "outlook.com",
  "icloud.com.br": "icloud.com",
  "uol.com": "uol.com.br",
  "bol.com": "bol.com.br",
  "terra.com": "terra.com.br",
};

/** Finais de domínio digitados errado: .con, .cmo, .com.bt... */
const TLD_FIXES: Array<[RegExp, string]> = [
  [/\.(con|cpm|vom|xom|cim|cin|coom|comm|cmo|ocm|om|c0m)$/, ".com"],
  [/\.com\.(bt|be|rb|b|brr|bra)$/, ".com.br"],
  [/\.(con|cpm|vom|xom|cim|cmo|ocm|om)\.br$/, ".com.br"],
  [/\.com\.?$/, ".com"],
];

/** Distância entre textos, contando troca de duas letras vizinhas (gmial) como um erro só. */
function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/**
 * Se o e-mail parece ter um erro de digitação comum no domínio (gmail.con, gmial.com, hotmai.com),
 * devolve a versão provavelmente certa. Senão, null. Nunca troca nada sozinho: quem chama decide.
 */
export function suggestEmailFix(value: string): string | null {
  const email = value.trim().toLowerCase();
  const at = email.lastIndexOf("@");
  if (at < 1 || at === email.length - 1) return null;
  const user = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (KNOWN_DOMAINS.includes(domain)) return null;

  let fixed = DOMAIN_FIXES[domain] ?? domain;
  for (const [re, rep] of TLD_FIXES) {
    if (re.test(fixed)) {
      fixed = fixed.replace(re, rep);
      break;
    }
  }
  fixed = DOMAIN_FIXES[fixed] ?? fixed;

  if (!KNOWN_DOMAINS.includes(fixed)) {
    let best: string | null = null;
    let bestDist = Infinity;
    for (const known of KNOWN_DOMAINS) {
      const d = editDistance(fixed, known);
      if (d < bestDist) {
        bestDist = d;
        best = known;
      }
    }
    const limit = fixed.length >= 9 ? 2 : 1;
    if (best && bestDist <= limit) fixed = best;
  }

  return fixed !== domain ? `${user}@${fixed}` : null;
}

/** Os dois campos de e-mail batem (sem diferença de maiúsculas e espaços). */
export function sameEmail(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** Campo de e-mail sem maiúscula automática nem corretor no teclado do celular. */
export const emailInputProps = {
  type: "email",
  inputMode: "email",
  autoCapitalize: "none",
  autoCorrect: "off",
  spellCheck: false,
} as const;
