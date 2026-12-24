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
// Start and end of each range, one after the other, because a large output can hold very many of them.
type Ranges = number[];

// Replaces ranges once, taking overlapping ones as one.
function replaceRanges(text: string, ranges: Ranges, placeholder: (part: string) => string): string {
  if (!ranges.length) return text;
  // One number per range sorts by start, then by the longer range first.
  const size = text.length + 1, sorted = new Float64Array(ranges.length / 2);
  for (let index = 0; index < sorted.length; index++) sorted[index] = ranges[2 * index]! * size + text.length - ranges[2 * index + 1]!;
  sorted.sort();
  const parts: string[] = [];
  let from = 0, start = -1, end = 0;
  const close = () => { if (start >= 0) { parts.push(text.slice(from, start), placeholder(text.slice(start, end))); from = end; } };
  for (const packed of sorted) {
    const next = Math.floor(packed / size), stop = text.length - packed % size;
    if (start < 0 || next >= end) { close(); start = next; end = stop; }
    else end = Math.max(end, stop);
  }
  close();
  parts.push(text.slice(from));
  return parts.join("");
}

// A text while 0.1.8's replacement is replayed on it. Its runs name the original
// text behind it, as four numbers each: start in this text, start and end in the
// original, and 1 when the run stands for a hidden value as a whole.
type Replay = { text: string; runs: number[] };
const unchanged = (text: string): Replay => ({ text, runs: [0, 0, text.length, 0] });
function replay(view: Replay, values: readonly string[], ranges: Ranges): Replay {
  for (const value of values) {
    let at = view.text.indexOf(value);
    if (at === -1) continue;
    const { text, runs } = view, next: number[] = [];
    let run = 0, from = 0, length = 0;
    const move = (end: number, hide: boolean) => {
      let first = -1, last = 0;
      while (from < end) {
        const stop = runs[run + 4] ?? text.length, till = Math.min(stop, end), whole = runs[run + 3]!;
        const start = whole ? runs[run + 1]! : runs[run + 1]! + from - runs[run]!;
        last = whole ? runs[run + 2]! : start + till - from;
        if (first < 0) first = start;
        if (!hide) { next.push(length, start, last, whole); length += till - from; }
        from = till;
        if (from === stop) run += 4;
      }
      if (hide) { next.push(length, first, last, 1); length += PLACEHOLDER.length; ranges.push(first, last); }
    };
    for (; at !== -1; at = text.indexOf(value, from)) { move(at, false); move(at + value.length, true); }
    move(text.length, false);
    view = { text: text.replaceAll(value, () => PLACEHOLDER), runs: next };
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

// Also reads each link inside a text, from its scheme to the next space or link.
function linkPasswordsWithin(text: string): string[] {
  const found = linkPasswords(text);
  for (let mark = text.indexOf("://"), last = 0; mark !== -1;) {
    let start = mark;
    while (start > last && /[a-z0-9+.-]/i.test(text[start - 1]!)) start--;
    last = mark + 3;
    const next = text.indexOf("://", last);
    const link = text.slice(start, next === -1 ? undefined : next).replace(/^[^a-z]+/i, "").split(/\s/, 1)[0]!;
    if (link.includes("@")) found.push(...linkPasswords(link));
    mark = next;
  }
  return found;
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
  private asKnown(value: string): string { return replay(unchanged(value), this.known.at(-1)!, []).text; }

  /** Registers a vendor secret as sent and as 0.1.8 read it. */
  addFromAnswer(value: string): void {
    if (!value) return;
    this.add(value, false);
    this.addEarlier(this.asKnown(value));
  }

  /** Registers the password of every link, whether it parses as sent, only as 0.1.8 read it, or only without every known value. */
  addLinkPassword(value: string): boolean {
    const hidden: string[] = [];
    const masked = replaceRanges(value, this.search(value, this.knownForms), (part) => `***${hidden.push(part) - 1}***`);
    const restored = linkPasswordsWithin(masked).map((password) => password.replace(/\*\*\*(\d+)\*\*\*/g, (token, index) => hidden[Number(index)] ?? token));
    const sent = [...linkPasswordsWithin(value), ...restored], read = linkPasswords(this.asKnown(value));
    for (const password of sent) this.add(password, false);
    for (const password of read) {
      this.addEarlier(password);
      if (!password.includes(PLACEHOLDER)) this.add(password);
    }
    return sent.length > 0 || read.length > 0;
  }

  private search(text: string, forms: ReadonlyMap<string, boolean>): Ranges {
    const ranges: Ranges = [];
    for (const [form, open] of forms) {
      const wanted = compileForm(form);
      for (let at = indexOfForm(text, wanted, 0); at !== -1; at = indexOfForm(text, wanted, at + 1)) {
        base64End.lastIndex = at + form.length;
        ranges.push(at, open && base64End.test(text) ? base64End.lastIndex : at + form.length);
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
      const answer = replay(unchanged(value), known, ranges);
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
