const BRAZILIAN_DDDS = new Set([
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "19",
  "21",
  "22",
  "24",
  "27",
  "28",
  "31",
  "32",
  "33",
  "34",
  "35",
  "37",
  "38",
  "41",
  "42",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48",
  "49",
  "51",
  "53",
  "54",
  "55",
  "61",
  "62",
  "63",
  "64",
  "65",
  "66",
  "67",
  "68",
  "69",
  "71",
  "73",
  "74",
  "75",
  "77",
  "79",
  "81",
  "82",
  "83",
  "84",
  "85",
  "86",
  "87",
  "88",
  "89",
  "91",
  "92",
  "93",
  "94",
  "95",
  "96",
  "97",
  "98",
  "99"
]);

export function normalizeDigits(value: string): string {
  return value.replace(/\D+/g, "");
}

export function normalizeCep(value: string): string {
  return normalizeDigits(value).slice(0, 8);
}

export function parseBrazilianMoneyToCents(value: string): number | null {
  const cleaned = value.trim().replace(/\s+/g, "").replace(/\./g, "").replace(",", ".");
  if (!cleaned) {
    return null;
  }

  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return Math.round(parsed * 100);
}

export function isValidBrazilianDdd(ddd: string): boolean {
  return BRAZILIAN_DDDS.has(ddd);
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return "A senha precisa ter pelo menos 8 caracteres.";
  }

  if (!/[a-z]/.test(password)) {
    return "A senha precisa ter pelo menos uma letra minúscula.";
  }

  if (!/[A-Z]/.test(password)) {
    return "A senha precisa ter pelo menos uma letra maiúscula.";
  }

  if (!/\d/.test(password)) {
    return "A senha precisa ter pelo menos um número.";
  }

  if (!/[^\w\s]/.test(password)) {
    return "A senha precisa ter pelo menos um caractere especial.";
  }

  return null;
}

export function isValidBrazilianPhoneDigits(phoneDigits: string): boolean {
  return /^55\d{10,11}$/.test(phoneDigits);
}

