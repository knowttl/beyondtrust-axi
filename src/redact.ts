// Values shorter than this are hidden in plain, escaped and encoded form only,
// because their base64 cores would be too short to be unambiguous.
const MIN_ENCODED_SECRET = 8;

// A form to find in text. Its percent escapes match with their hex digits in
// any case, every other character exactly. The search looks for the longest
// part without such digits, so the text itself is never rewritten to match.
type Form = { text: string; anyCase: Set<number>; anchor: string; offset: number };

const compiled = new Map<string, Form>();
function compileForm(text: string): Form {
  const known = compiled.get(text);
  if (known) return known;
  const anyCase = new Set<number>();
  for (const { index } of text.matchAll(/%[0-9a-f]{2}/gi)) {
    for (const at of [index + 1, index + 2]) if (/[a-f]/i.test(text[at]!)) anyCase.add(at);
  }
  let offset = 0, length = 0;
  for (let start = 0, at = 0; at <= text.length; at++) {
    if (at < text.length && !anyCase.has(at)) continue;
    if (at - start > length) { offset = start; length = at - start; }
    start = at + 1;
  }
  const form = { text, anyCase, anchor: text.slice(offset, offset + length), offset };
  compiled.set(text, form);
  return form;
}

// Whether the form stands at this place in the text.
function formAt(text: string, at: number, form: Form): boolean {
  if (at < 0 || at + form.text.length > text.length) return false;
  for (let index = 0; index < form.text.length; index++) {
    const found = text[at + index]!, wanted = form.text[index]!;
    if (found !== wanted && !(form.anyCase.has(index) && found.toLowerCase() === wanted.toLowerCase())) return false;
  }
  return true;
}

function indexOfForm(text: string, form: Form, from: number): number {
  for (let at = text.indexOf(form.anchor, from + form.offset); at !== -1; at = text.indexOf(form.anchor, at + 1)) {
    if (formAt(text, at - form.offset, form)) return at - form.offset;
  }
  return -1;
}

// The last base64 character of a value whose length is not a multiple of three
// also holds bits of what follows, so it is no part of the stable core.
const base64End = /(?:[A-Za-z0-9+/_-]|%2[bf]|\\\/)(?:=|%3d){0,2}/iy;

function directForms(secret: string): string[] {
  return [secret, JSON.stringify(secret).slice(1, -1),
    ...(secret.isWellFormed() ? [encodeURIComponent(secret), new URLSearchParams({ secret }).toString().slice("secret=".length)] : [])];
}

const PLACEHOLDER = "***redacted***";
type Range = [start: number, end: number];

// Replaces ranges once, taking overlapping ones as one.
function replaceRanges(text: string, ranges: Range[], placeholder: (part: string) => string): string {
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let result = "", from = 0;
  for (let index = 0; index < ranges.length;) {
    const start = ranges[index]![0];
    let end = ranges[index]![1];
    while (++index < ranges.length && ranges[index]![0] < end) end = Math.max(end, ranges[index]![1]);
    result += text.slice(from, start) + placeholder(text.slice(start, end));
    from = end;
  }
  return result + text.slice(from);
}

// A text while 0.1.8's replacement is replayed on it, with the range of the
// original text behind each character once something was replaced.
type Replay = { text: string; origin?: Range[] };
function replay(view: Replay, values: readonly string[], ranges: Range[]): Replay {
  for (const value of values) {
    if (!view.text.includes(value)) continue;
    const { origin } = view, moved: Range[] = [];
    const behind = (index: number): Range => origin ? origin[index]! : [index, index + 1];
    let text = "";
    let from = 0;
    for (const piece of view.text.split(value)) {
      if (from) {
        const hidden: Range = [behind(from - value.length)[0], behind(from - 1)[1]];
        ranges.push(hidden);
        text += PLACEHOLDER;
        for (let index = 0; index < PLACEHOLDER.length; index++) moved.push(hidden);
      }
      text += piece;
      for (let index = 0; index < piece.length; index++) moved.push(behind(from + index));
      from += piece.length + value.length;
    }
    view = { text, origin: moved };
  }
  return view;
}
const longestFirst = (values: Iterable<string>) => [...values].sort((a, b) => b.length - a.length);

function linkPasswords(value: string): string[] {
  const url = value.startsWith("//") ? `https:${value}` : value;
  const password = URL.canParse(url) ? new URL(url).password : "";
  if (!password) return [];
  try { return [password, decodeURIComponent(password)]; } catch { return [password]; }
}

/**
 * Collects every value to hide, finds all of them in the original text and replaces the merged ranges once.
 * The ranges 0.1.8 hid are always among them, because its own replacement is replayed beside the search.
 */
export class SecretRedactor {
  // Each form to find, and whether an unstable base64 end belongs to it.
  private readonly forms = new Map<string, boolean>();
  // The values 0.1.8 registered, and those it knew before each answer.
  private readonly earlier = new Set<string>();
  private readonly known: string[][] = [[]];
  private knownForms = this.forms;
  private sorted: string[] | undefined;

  /** With earlier false the value is one 0.1.8 did not register. */
  add(secret: string | undefined, earlier = true): void {
    if (!secret) return;
    for (const form of directForms(secret)) if (!this.forms.has(form)) this.forms.set(form, false);
    if (earlier) this.addEarlier(secret);
    if (secret.length < MIN_ENCODED_SECRET) return;
    const bytes = Buffer.from(secret);
    // Each of the three byte alignments gives a stable core inside longer base64 text.
    for (const offset of [0, 1, 2]) {
      const core = Buffer.concat([Buffer.alloc(offset), bytes]).toString("base64").slice(Math.ceil(offset * 8 / 6), Math.floor((offset + bytes.length) * 8 / 6));
      const open = (offset + bytes.length) % 3 !== 0;
      for (const form of [core, core.replaceAll("+", "-").replaceAll("/", "_"), encodeURIComponent(core), core.replaceAll("/", "\\/")]) this.forms.set(form, open || this.forms.get(form) === true);
    }
  }

  private addEarlier(secret: string): void {
    for (const form of directForms(secret)) this.earlier.add(form);
    this.sorted = undefined;
  }

  /** Marks the values known before an API answer, which 0.1.8 replaced before it looked for vendor secrets. */
  beginAnswer(): void {
    if (this.earlier.size !== this.known.at(-1)!.length) this.known.push(longestFirst(this.earlier));
    this.knownForms = new Map(this.forms);
  }
  private asKnown(value: string): string { return replay({ text: value }, this.known.at(-1)!, []).text; }

  /** Registers a vendor secret as sent and as 0.1.8 read it. */
  addFromAnswer(value: string): void {
    if (!value) return;
    this.add(value, false);
    this.addEarlier(this.asKnown(value));
  }

  /** Registers the password of a link, whether it parses as sent, only as 0.1.8 read it, or only without every known value. */
  addLinkPassword(value: string): boolean {
    const hidden: string[] = [];
    const masked = replaceRanges(value, this.search(value, this.knownForms), (part) => `***${hidden.push(part) - 1}***`);
    const restored = linkPasswords(masked).map((password) => password.replace(/\*\*\*(\d+)\*\*\*/g, (token, index) => hidden[Number(index)] ?? token));
    const sent = [...linkPasswords(value), ...restored], read = linkPasswords(this.asKnown(value));
    for (const password of sent) this.add(password, false);
    for (const password of read) {
      this.addEarlier(password);
      if (!password.includes(PLACEHOLDER)) this.add(password);
    }
    return sent.length > 0 || read.length > 0;
  }

  private search(text: string, forms: ReadonlyMap<string, boolean>): Range[] {
    const ranges: Range[] = [];
    for (const [form, open] of forms) {
      const wanted = compileForm(form);
      for (let at = indexOfForm(text, wanted, 0); at !== -1; at = indexOfForm(text, wanted, at + 1)) {
        base64End.lastIndex = at + form.length;
        ranges.push([at, open && base64End.test(text) ? base64End.lastIndex : at + form.length]);
      }
    }
    return ranges;
  }

  text(value: string): string {
    const ranges = this.search(value, this.forms);
    this.sorted ??= longestFirst(this.earlier);
    // 0.1.8 replaced the known values in the answer, then every value in each field and in the finished output.
    const seen = new Set<string>();
    for (const known of this.known) {
      const answer = replay({ text: value }, known, ranges);
      if (seen.has(answer.text)) continue;
      seen.add(answer.text);
      replay(replay(answer, this.sorted, ranges), this.sorted, ranges);
    }
    return replaceRanges(value, ranges, () => PLACEHOLDER);
  }

  value(value: unknown): unknown {
    if (typeof value === "string") return this.text(value);
    if (Array.isArray(value)) return value.map((child) => this.value(child));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, child]) => [this.text(key), this.value(child)]));
    return value;
  }
}
