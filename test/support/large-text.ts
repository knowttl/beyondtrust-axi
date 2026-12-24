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
  digits: () => { redactor.addLinkPassword("https://svc:0@h.example/"); return "00000000-0000-4000-8000-000000000001 ".repeat(60_000); },
  touching: () => { redactor.addLinkPassword("https://svc:1@h.example/"); return "1".repeat(2_000_000); },
  letters: () => { redactor.addLinkPassword("https://svc:e@h.example/"); return "e".repeat(1_000_000); },
};
let output = redactor.text(texts[process.argv[2]!]!());
output = redactor.text(output);
let places = 0;
for (let at = output.indexOf("***redacted***"); at !== -1; at = output.indexOf("***redacted***", at + 14)) places++;
console.log(places);
