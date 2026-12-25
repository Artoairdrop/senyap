import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTransferPreview } from "../sdk-adapter.js";

const addr = (c) => c.repeat(180);
const demo = [
  { name: "Sari", payAddress: addr("A"), amount: "50", note: "Creator payout" },
  { name: "Bimo", payAddress: addr("B"), amount: "50", note: "Creator payout" },
  { name: "Rani", payAddress: addr("C"), amount: "25", note: "Creator payout" },
  { name: "Dimas", payAddress: addr("D"), amount: "25", note: "Creator payout" },
];
const policy = { budget: "500", perPersonCap: "100", approvalThreshold: "200" };

test("preview maps a valid batch to mint + multi-receiver payload", () => {
  const { ok, payload } = buildTransferPreview(demo, policy);
  assert.equal(ok, true);
  assert.match(payload.mode, /preview/);
  assert.equal(payload.mint.amount, "150");
  assert.equal(payload.mint.amountMicro, "150000000");
  assert.equal(payload.transfer.receiverCount, 4);
  assert.equal(payload.transfer.receivers[0].payAddress, addr("A"));
  assert.equal(payload.transfer.receivers[0].amountMicro, "50000000");
  const sum = payload.transfer.receivers.reduce((s, r) => s + BigInt(r.amountMicro), 0n);
  assert.equal(sum, BigInt(payload.totalMicro)); // receivers sum to the mint, exactly
  assert.equal(payload.requiresOwnerApproval, false);
});

test("preview refuses invalid rows and mandate blocks", () => {
  const bad = [{ name: "Sari", payAddress: "0x1234", amount: "50", note: "" }];
  const r1 = buildTransferPreview(bad, policy);
  assert.equal(r1.ok, false);
  assert.equal(r1.payload, null);
  assert.match(r1.errors.join(" "), /Pay Address/);

  const overCap = [{ name: "Sari", payAddress: addr("A"), amount: "150", note: "" }];
  const r2 = buildTransferPreview(overCap, policy);
  assert.equal(r2.ok, false);
  assert.match(r2.errors.join(" "), /per-person cap/);
});

test("preview flags owner approval above the threshold", () => {
  const big = [
    { name: "Sari", payAddress: addr("A"), amount: "100", note: "" },
    { name: "Bimo", payAddress: addr("B"), amount: "100", note: "" },
    { name: "Rani", payAddress: addr("C"), amount: "100", note: "" },
  ];
  const { ok, payload } = buildTransferPreview(big, policy);
  assert.equal(ok, true);
  assert.equal(payload.requiresOwnerApproval, true);
});

test("preview surfaces leak warnings without blocking", () => {
  const leaky = [
    { name: "Sari", payAddress: addr("A"), amount: "51.37", note: "for Sari" },
    { name: "Bimo", payAddress: addr("A"), amount: "49.11", note: "payout" },
    { name: "Rani", payAddress: addr("C"), amount: "25.03", note: "payout" },
  ];
  const { ok, warnings } = buildTransferPreview(leaky, policy);
  assert.equal(ok, true);
  assert.ok(warnings.length >= 3);
});
