import { describe, expect, it } from "vitest";
import { formatBrPhone, isValidBrPhone, isValidEmail, sanitizeMessageHtml } from "@/lib/validation";

describe("sanitizeMessageHtml", () => {
  it("remove script e mantém só negrito, itálico e sublinhado", () => {
    const dirty =
      '<p>Oi <strong>forte</strong> <em>leve</em> <u>sub</u></p><script>alert(1)</script><img src=x onerror="alert(2)"><a href="javascript:alert(3)">link</a><p onclick="alert(4)">x</p>';
    const clean = sanitizeMessageHtml(dirty);
    expect(clean).toBe("<p>Oi <strong>forte</strong> <em>leve</em> <u>sub</u></p>link<p>x</p>");
    expect(clean).not.toMatch(/script|onerror|onclick|javascript|<img|<a/i);
  });

  it("texto colado como <script> vira texto inofensivo", () => {
    const clean = sanitizeMessageHtml("<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>");
    expect(clean).toBe("<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>");
  });
});

describe("telefone brasileiro", () => {
  it("aceita celular e fixo com DDD", () => {
    expect(isValidBrPhone("(11) 91234-5678")).toBe(true);
    expect(isValidBrPhone("11 3456-7890")).toBe(true);
    expect(isValidBrPhone("+55 21 99876-5432")).toBe(true);
  });
  it("recusa sem DDD ou mal formado", () => {
    expect(isValidBrPhone("91234-5678")).toBe(false);
    expect(isValidBrPhone("(11) 81234-5678")).toBe(false);
    expect(isValidBrPhone("(01) 91234-5678")).toBe(false);
  });
  it("formata", () => {
    expect(formatBrPhone("11912345678")).toBe("(11) 91234-5678");
  });
});

describe("e-mail", () => {
  it("valida", () => {
    expect(isValidEmail("nome+teste2@gmail.com")).toBe(true);
    expect(isValidEmail("nome@")).toBe(false);
  });
});
