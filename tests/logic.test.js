import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseAmount, formatAmount, looksLikePayAddress, validateBatch,
  batchTotal, policyCheck, leakCheck, observerView, receiptPayload, parseCsv,
} from "../logic.js";

const addr = (c) => c.repeat(180);
const demo = [
  { name: "Sari", payAddress: addr("A"), amount: "50", note: "Creator payout" },
  { name: "Bimo", payAddress: addr("B"), amount: "50", note: "Creator payout" },
  { name: "Rani", payAddress: addr("C"), amount: "25.5", note: "Creator payout" },
];

test("amounts parse and format without float drift", () => {
  assert.equal(parseAmount("25.5"), 25_500_000n);
  assert.equal(parseAmount("0.000001"), 1n);
  assert.equal(parseAmount("1.1234567"), null);
  assert.equal(parseAmount("abc"), null);
  assert.equal(formatAmount(25_500_000n), "25.5");
  assert.equal(formatAmount(batchTotal(demo)), "125.5");
});

test("pay address shape check", () => {
  assert.equal(looksLikePayAddress(addr("x")), true);
  assert.equal(looksLikePayAddress("0x1234"), false);
});

test("validation catches bad rows", () => {
  assert.deepEqual(validateBatch(demo), []);
  const bad = [{ name: "", payAddress: "nope", amount: "0" }];
  assert.equal(validateBatch(bad).length, 3);
});

test("policy blocks over-budget and over-cap, flags approval", () => {
  const policy = { budget: "100", perPersonCap: "40", approvalThreshold: "80" };
  const levels = policyCheck(demo, policy).map((i) => i.level);
  assert.ok(levels.includes("block"));
  assert.ok(levels.includes("approve"));
  const ok = policyCheck(demo, { budget: "500", perPersonCap: "100", approvalThreshold: "500" });
  assert.equal(ok[0].level, "ok");
});

test("leak check flags reuse, unique amounts, named notes", () => {
  const leaky = [
    { name: "Sari", payAddress: addr("A"), amount: "51.37", note: "for Sari" },
    { name: "Bimo", payAddress: addr("A"), amount: "49.11", note: "payout" },
    { name: "Rani", payAddress: addr("C"), amount: "25.03", note: "payout" },
  ];
  const w = leakCheck(leaky).join(" ");
  assert.match(w, /appears 2 times/);
  assert.match(w, /unique/);
  assert.match(w, /contains their name/);
  assert.match(leakCheck(demo).join(" "), /No obvious leaks/);
});

test("observer view hides individuals from the public", () => {
  const view = observerView(demo);
  assert.ok(!view.public.join(" ").includes("Sari"));
  assert.match(view.recipient(demo[0])[0], /50 USDT/);
  assert.match(view.organizer[0], /125\.5 USDT/);
});

test("receipt payload discloses one recipient only", () => {
  const p = receiptPayload("batch-1", demo[0]);
  assert.match(p, /Sari/);
  assert.ok(!p.includes("Bimo"));
  assert.ok(!p.includes(addr("A"))); // fingerprint only, never the full address
});

test("csv import skips header, keeps notes, flags short lines", () => {
  const csv = `name,payAddress,amount,note
Sari,${addr("A")},50,Creator payout
Bimo,${addr("B")},25
broken-line`;
  const { recipients, errors } = parseCsv(csv);
  assert.equal(recipients.length, 2);
  assert.equal(recipients[1].note, "Creator payout");
  assert.equal(errors.length, 1);
  assert.deepEqual(validateBatch(recipients), []);
});
