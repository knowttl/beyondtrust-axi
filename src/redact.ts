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
type Find = (from: number) => number;
// Like 0.1.8, hides a short value inside a placeholder too. In a long text that hides
// nothing more and multiplies the text until a small heap is full, so there it is skipped.
function outsidePlaceholders(text: string, value: string, find: Find): Find {
  if (text.length <= 1_000_000 || !PLACEHOLDER.includes(value)) return find;
  return (from) => {
    let at = find(from);
    while (at !== -1 && text.slice(Math.max(0, at + value.length - PLACEHOLDER.length), at + PLACEHOLDER.length).includes(PLACEHOLDER)) at = find(at + 1);
    return at;
  };
}

// Large lists stay outside the JavaScript heap. Short ones are plain arrays, which are cheaper to make.
type Numbers = number[] | Uint8Array | Uint32Array;
const numbers = (size: number, Large: typeof Uint8Array | typeof Uint32Array): Numbers => size < 4096 ? new Array<number>(size).fill(0) : new Large(size);

// The hidden ranges of a text. One mark per character tells where a range starts (1)
// and goes on (2), so overlapping ranges become one and their number takes no memory.
class Hidden {
  private marks: Numbers | undefined;
  private readonly text: string;
  constructor(text: string) { this.text = text; }

  add(start: number, end: number): void {
    this.marks ??= numbers(this.text.length, Uint8Array);
    this.marks[start] ||= 1;
    this.marks.fill(2, start + 1, end);
  }

  /** Returns the text before, between and after the ranges. */
  shown(hidden?: string[]): string[] {
    const { text, marks } = this, parts: string[] = [];
    if (!marks) return [text];
    let at = 0;
    for (;;) {
      const from = at;
      while (at < text.length && !marks[at]) at++;
      parts.push(text.slice(from, at));
      if (at === text.length) break;
      const start = at++;
      while (at < text.length && marks[at] === 2) at++;
      hidden?.push(text.slice(start, at));
    }
    return parts;
  }
}

// A text while 0.1.8's replacement is replayed on it. Its runs are the hidden places,
// as four numbers each: start and end in this text, start and end in the original.
// The text between two runs is unchanged.
type Replay = { text: string; runs: Numbers; count: number; used: readonly string[] };
const unchanged = (text: string): Replay => ({ text, runs: [], count: 0, used: [] });
function replay(view: Replay, values: readonly string[], hidden?: Hidden): Replay {
  for (const value of values) {
    const { text, runs, count: size, used } = view, find = outsidePlaceholders(text, value, (from) => text.indexOf(value, from));
    let hits = 0;
    for (let at = find(0); at !== -1; at = find(at + value.length)) hits++;
    if (!hits) continue;
    // Each hit adds its own run and can cut an earlier one in two.
    const next = numbers(size + 8 * hits, Uint32Array), parts: string[] = [];
    let count = 0, run = 0, from = 0, length = 0;
    const push = (characters: number, start: number, end: number) => {
      next[count++] = length; next[count++] = length += characters; next[count++] = start; next[count++] = end;
    };
    // The original place of unhidden text after the runs passed so far.
    const original = (at: number) => run ? at - runs[run - 3]! + runs[run - 1]! : at;
    const keep = (end: number) => {
      parts.push(text.slice(from, end));
      for (; run < size && runs[run]! < end; run += 4) {
        // A run cut by an earlier hit may start before this place, which only its end decides.
        const start = runs[run]!, stop = Math.min(runs[run + 1]!, end);
        length += start - from;
        push(stop - start, runs[run + 2]!, runs[run + 3]!);
        from = stop;
        if (stop < runs[run + 1]!) return;
      }
      length += end - from;
      from = end;
    };
    for (let at = find(0); at !== -1; at = find(from)) {
      keep(at);
      const start = run < size && runs[run]! <= at ? runs[run + 2]! : original(at);
      from = at + value.length;
      while (run < size && runs[run + 1]! <= from) run += 4;
      const end = run < size && runs[run]! < from ? runs[run + 3]! : original(from);
      push(PLACEHOLDER.length, start, end);
      hidden?.add(start, end);
    }
    keep(text.length);
    view = { text: parts.join(PLACEHOLDER), runs: next, count, used: [...used, value] };
  }
  return view;
}
const longestFirst = (values: Iterable<string>) => [...values].sort((a, b) => b.length - a.length);

function withDecoded(password: string): string[] {
  try { return [password, decodeURIComponent(password)]; } catch { return [password]; }
}
function linkPasswords(value: string): string[] {
  const url = value.startsWith("//") ? `https:${value}` : value;
  const password = URL.canParse(url) ? new URL(url).password : "";
  return password ? withDecoded(password) : [];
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
  private asKnown(value: string): string { return replay(unchanged(value), this.known.at(-1)!).text; }

  /** Registers a vendor secret as sent and as 0.1.8 read it. */
  addFromAnswer(value: string): void {
    if (!value) return;
    this.add(value, false);
    this.addEarlier(this.asKnown(value));
  }

  /** Registers the password of a link, whether it parses as sent, only as 0.1.8 read it, or only without every known value. */
  addLinkPassword(value: string): boolean {
    if (!value.includes("@")) return false;
    const hidden: string[] = [];
    const masked = this.search(value, this.knownForms).shown(hidden).map((part, index) => index ? `***${index - 1}***${part}` : part).join("");
    const restored = linkPasswords(masked).flatMap((password) => withDecoded(password.replace(/\*\*\*(\d+)\*\*\*/g, (token, index) => hidden[Number(index)] ?? token)));
    const sent = [...linkPasswords(value), ...restored], read = linkPasswords(this.asKnown(value));
    for (const password of sent) this.add(password, false);
    for (const password of read) {
      this.addEarlier(password);
      if (!password.includes(PLACEHOLDER)) this.add(password);
    }
    return sent.length > 0 || read.length > 0;
  }

  private search(text: string, forms: ReadonlyMap<string, boolean>): Hidden {
    const hidden = new Hidden(text);
    for (const [form, open] of forms) {
      const wanted = compileForm(form), find = outsidePlaceholders(text, form, (from) => indexOfForm(text, wanted, from));
      for (let at = find(0); at !== -1; at = find(at + 1)) {
        base64End.lastIndex = at + form.length;
        hidden.add(at, open && base64End.test(text) ? base64End.lastIndex : at + form.length);
      }
    }
    return hidden;
  }

  text(value: string): string {
    const hidden = this.search(value, this.forms);
    this.sorted ??= longestFirst(this.earlier);
    // 0.1.8 replaced the known values in the answer, then every value in each field and in the finished output.
    const seen = new Set<string>();
    for (const known of this.known) {
      const answer = replay(unchanged(value), known, hidden), used = JSON.stringify(answer.used);
      if (seen.has(used)) continue;
      seen.add(used);
      replay(replay(answer, this.sorted, hidden), this.sorted, hidden);
    }
    return hidden.shown().join(PLACEHOLDER);
  }

  value(value: unknown): unknown {
    if (typeof value === "string") return this.text(value);
    if (Array.isArray(value)) return value.map((child) => this.value(child));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, child]) => [this.text(key), this.value(child)]));
    return value;
  }
}
