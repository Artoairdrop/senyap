// Senyap core logic — pure functions, no DOM, unit-tested in tests/logic.test.js
// Money is handled as integer micro-units (6 decimals, like USDT/USDC) to avoid float drift.

export const MICRO = 1_000_000n;

export function parseAmount(str) {
  const s = String(str).trim().replace(",", ".");
  if (!/^\d+(\.\d{1,6})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  return BigInt(whole) * MICRO + BigInt(frac.padEnd(6, "0"));
}

export function formatAmount(micro) {
  const neg = micro < 0n;
  const abs = neg ? -micro : micro;
  const whole = abs / MICRO;
  const frac = String(abs % MICRO).padStart(6, "0").replace(/0+$/, "");
  return (neg ? "-" : "") + whole.toString() + (frac ? "." + frac : "");
}

// Anoma Pay Addresses are Base64URL strings encoding four public keys (~180 chars).
export function looksLikePayAddress(s) {
  return typeof s === "string" && /^[A-Za-z0-9_-]{120,220}$/.test(s.trim());
}

export function validateBatch(recipients) {
  const errors = [];
  if (!recipients.length) errors.push("Batch is empty.");
  recipients.forEach((r, i) => {
    if (!r.name?.trim()) errors.push(`Row ${i + 1}: name is missing.`);
    if (!looksLikePayAddress(r.payAddress || ""))
      errors.push(`Row ${i + 1} (${r.name || "?"}): Pay Address does not look valid.`);
    const amt = parseAmount(r.amount ?? "");
    if (amt === null || amt <= 0n)
      errors.push(`Row ${i + 1} (${r.name || "?"}): amount must be greater than 0.`);
  });
  return errors;
}

export function batchTotal(recipients) {
  return recipients.reduce((sum, r) => sum + (parseAmount(r.amount ?? "") ?? 0n), 0n);
}

// Agent guardrails: the payout agent may only act inside a mandate the owner set.
export function policyCheck(recipients, policy) {
  const issues = [];
  const total = batchTotal(recipients);
  const budget = parseAmount(policy.budget ?? "");
  const perPerson = parseAmount(policy.perPersonCap ?? "");
  const approval = parseAmount(policy.approvalThreshold ?? "");
  if (budget !== null && total > budget)
    issues.push({ level: "block", text: `Total ${formatAmount(total)} exceeds the agent budget cap ${formatAmount(budget)}.` });
  if (perPerson !== null)
    for (const r of recipients) {
      const amt = parseAmount(r.amount ?? "") ?? 0n;
      if (amt > perPerson)
        issues.push({ level: "block", text: `${r.name}: ${formatAmount(amt)} exceeds the per-person cap ${formatAmount(perPerson)}.` });
    }
  if (approval !== null && total > approval)
    issues.push({ level: "approve", text: `Total ${formatAmount(total)} is above the approval threshold ${formatAmount(approval)} — owner must approve before the agent pays.` });
  if (!issues.length)
    issues.push({ level: "ok", text: "Inside the mandate: the agent may prepare this batch without extra approval." });
  return issues;
}

// Privacy leak check: shielded transfers hide sender/amount/recipient inside the pool,
// but habits around the payment can still fingerprint people.
export function leakCheck(recipients) {
  const warnings = [];
  const byAddress = new Map();
  const byAmount = new Map();
  for (const r of recipients) {
    byAddress.set(r.payAddress, (byAddress.get(r.payAddress) || 0) + 1);
    const amt = formatAmount(parseAmount(r.amount ?? "") ?? 0n);
    byAmount.set(amt, (byAmount.get(amt) || 0) + 1);
    if (r.note && r.name && r.note.toLowerCase().includes(r.name.toLowerCase()))
      warnings.push(`${r.name}: the public note contains their name — keep notes generic.`);
  }
  for (const [addr, n] of byAddress)
    if (n > 1) warnings.push(`One Pay Address appears ${n} times — reuse links those payouts together. Ask for a fresh address per payout.`);
  const uniqueAmounts = [...byAmount.entries()].filter(([, n]) => n === 1).length;
  if (recipients.length >= 3 && uniqueAmounts === recipients.length)
    warnings.push("Every amount is unique — exact amounts can fingerprint recipients if one amount leaks. Consider rounding to shared tiers.");
  if (recipients.length === 1)
    warnings.push("A batch of one has no crowd to hide in. Shield earlier and pay inside a larger pool window.");
  if (!warnings.length) warnings.push("No obvious leaks: shared amount tiers, no address reuse, notes are clean.");
  return warnings;
}

// What each viewer can see. Inside the shielded pool, only the parties see a transfer;
// shielding (mint) and unshielding (burn) edges are public on-chain.
export function observerView(recipients, token = "USDT") {
  const total = formatAmount(batchTotal(recipients));
  return {
    public: [
      `A deposit entered the AnomaPay shielded pool on BNB Smart Chain (public edge).`,
      `Pool balance changed. Individual owners inside the pool are not visible.`,
      `No public record links the organizer to ${recipients.length} recipient(s), or shows any individual amount.`,
    ],
    recipient: (r) => [
      `${r.name} sees their own incoming shielded transfer: ${formatAmount(parseAmount(r.amount ?? "") ?? 0n)} ${token}.`,
      `They do not see other recipients or their amounts.`,
    ],
    organizer: [
      `Full batch: ${recipients.length} recipient(s), total ${total} ${token}.`,
      `Can selectively disclose one receipt (e.g. to an accountant) without exposing the rest.`,
    ],
  };
}

// Import a batch from CSV pasted from a spreadsheet.
// Columns: name,payAddress,amount,note (header row optional, note optional).
export function parseCsv(text) {
  const rows = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const recipients = [];
  const errors = [];
  rows.forEach((line, idx) => {
    const cells = line.split(",").map((c) => c.trim());
    if (idx === 0 && /^name$/i.test(cells[0])) return; // header
    if (cells.length < 3) {
      errors.push(`Line ${idx + 1}: expected name,payAddress,amount[,note].`);
      return;
    }
    const [name, payAddress, amount, ...noteParts] = cells;
    recipients.push({ name, payAddress, amount, note: noteParts.join(",") || "Creator payout" });
  });
  return { recipients, errors };
}

// Canonical payload for a selective-disclosure receipt. Hash it (SHA-256) in the UI layer.
export function receiptPayload(batchId, recipient, token = "USDT") {
  return JSON.stringify({
    app: "Senyap",
    batch: batchId,
    recipient: recipient.name,
    payAddressFingerprint: (recipient.payAddress || "").slice(0, 12) + "…",
    amount: formatAmount(parseAmount(recipient.amount ?? "") ?? 0n),
    token,
    network: "BNB Smart Chain via AnomaPay shielded pool",
  });
}
