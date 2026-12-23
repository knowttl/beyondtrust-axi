const MIN_ENCODED_SECRET = 8;

export class SecretRedactor {
  private readonly secrets = new Set<string>();

  add(secret: string | undefined): void {
    if (!secret) return;
    this.secrets.add(secret);
    this.secrets.add(JSON.stringify(secret).slice(1, -1));
    if (secret.isWellFormed()) {
      this.secrets.add(encodeURIComponent(secret));
      this.secrets.add(new URLSearchParams({ secret }).toString().slice("secret=".length));
    }
    if (secret.length < MIN_ENCODED_SECRET) return;
    const bytes = Buffer.from(secret);
    // Each of the three byte alignments gives a stable core inside longer base64 text.
    for (const offset of [0, 1, 2]) {
      const core = Buffer.concat([Buffer.alloc(offset), bytes]).toString("base64").slice(Math.ceil(offset * 8 / 6), Math.floor((offset + bytes.length) * 8 / 6));
      this.secrets.add(core);
      this.secrets.add(core.replaceAll("+", "-").replaceAll("/", "_"));
    }
  }

  text(value: string): string {
    for (const secret of [...this.secrets].sort((a, b) => b.length - a.length)) value = value.split(secret).join("***redacted***");
    return value;
  }

  value(value: unknown): unknown {
    if (typeof value === "string") return this.text(value);
    if (Array.isArray(value)) return value.map((child) => this.value(child));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, child]) => [this.text(key), this.value(child)]));
    return value;
  }
}
