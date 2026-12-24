// Values shorter than this are hidden in plain, escaped and encoded form only,
// because their base64 cores would be too short to be unambiguous.
const MIN_ENCODED_SECRET = 8;

// Percent escapes compare with their hex digits in any case. Upper-casing
// them keeps every index, so a match in the copy is a match in the text.
const upperEscapes = (text: string): string => text.includes("%") ? text.replace(/%[0-9a-f]{1,2}/gi, (escape) => escape.toUpperCase()) : text;

// Replaces one form in one linear pass.
function replaceForm(text: string, form: string, replacement: string): string {
  if (!form.includes("%")) return text.split(form).join(replacement);
  const haystack = upperEscapes(text), needle = upperEscapes(form);
  let result = "", from = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, from)) {
    result += text.slice(from, at) + replacement;
    from = at + needle.length;
  }
  return result + text.slice(from);
}

export class SecretRedactor {
  private readonly secrets = new Set<string>();
  private sorted: string[] | undefined;

  add(secret: string | undefined): void {
    if (!secret) return;
    this.secrets.add(secret);
    this.secrets.add(JSON.stringify(secret).slice(1, -1));
    if (secret.isWellFormed()) {
      this.secrets.add(encodeURIComponent(secret));
      this.secrets.add(new URLSearchParams({ secret }).toString().slice("secret=".length));
    }
    this.sorted = undefined;
    if (secret.length < MIN_ENCODED_SECRET) return;
    const bytes = Buffer.from(secret);
    // Each of the three byte alignments gives a stable core inside longer base64 text.
    for (const offset of [0, 1, 2]) {
      const core = Buffer.concat([Buffer.alloc(offset), bytes]).toString("base64").slice(Math.ceil(offset * 8 / 6), Math.floor((offset + bytes.length) * 8 / 6));
      for (const form of [core, core.replaceAll("+", "-").replaceAll("/", "_"), encodeURIComponent(core), core.replaceAll("/", "\\/")]) this.secrets.add(form);
    }
  }

  text(value: string): string {
    this.sorted ??= [...this.secrets].sort((a, b) => b.length - a.length);
    for (const secret of this.sorted) value = replaceForm(value, secret, "***redacted***");
    return value;
  }

  value(value: unknown): unknown {
    if (typeof value === "string") return this.text(value);
    if (Array.isArray(value)) return value.map((child) => this.value(child));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, child]) => [this.text(key), this.value(child)]));
    return value;
  }
}
