import { SecretRedactor } from "../../src/redact.ts";

// Runs in a child process with a small heap, and prints how many values the redactor hid in a large text.
const redactor = new SecretRedactor(), secret = "synthetic-secret-sentinel";
redactor.add(secret);
redactor.beginAnswer();
const filler = (characters: number) => "lorem ipsum ".repeat(characters / 12);
const texts: Record<string, () => string> = {
  one: () => filler(4_194_304) + secret,
  many: () => {
    const values = Array.from({ length: 100 }, (_, index) => `vendor-value-${index}-end`);
    for (const value of values) redactor.addFromAnswer(value);
    return values.map((value) => value + filler(41_943)).join("");
  },
  repeated: () => { redactor.addLinkPassword("https://svc:7@h.example/"); return "id: 1712,\n".repeat(419_430); },
};
console.log(redactor.text(texts[process.argv[2]!]!()).split("***redacted***").length - 1);
