// Senyap → Anoma App SDK adapter (preview / dry-run).
//
// This module maps a validated Senyap batch to the exact call shape the live
// settlement will use with @anomaorg/anoma-app-sdk, per docs/sdk-integration.md:
//   shield the budget (mint) → one atomic shielded transfer with multiple
//   receivers (ParametersDraftResolver.addReceiver per recipient) → recipients
//   unshield (burn) at the public edge.
//
// It deliberately does NOT settle anything: no network calls, no keys, no funds.
// Live execution additionally needs AnomaPay backend/indexer credentials from
// Heliax and the organizer's explicit approval. The preview exists so the
// payload can be inspected, unit-tested and reviewed before any of that.

import {
  validateBatch, batchTotal, formatAmount, parseAmount, policyCheck, leakCheck,
} from "./logic.js";

// Documented SDK surface this preview maps onto (docs.anoma.net/build-simple-app).
export const SDK_CALLS = [
  "isValidPayAddress / decodePayAddress — validate each receiver",
  "createUserKeyring / getPayAddressFromKeyring — organizer identity",
  "IndexerClient.addKeys — register discovery keys",
  "TransferBuilder.client.createMintResources + Permit2 + buildMintParameters — shield the batch budget",
  "ParametersDraftResolver.addReceiver — one receiver entry per recipient, single atomic transfer",
  "TransferBackendClient.estimateFee / statsQueue — fee and proving-time estimate",
  "TransferBackendClient.transfer / transactionStatus — submit and track (live mode only)",
];

// Build the dry-run payload for a batch. Returns { ok, errors, warnings, payload }.
// ok=false when validation fails or the agent mandate blocks the batch.
// A batch above the approval threshold previews fine but is flagged
// requiresOwnerApproval — the agent may not submit it alone.
export function buildTransferPreview(recipients, policy, { token = "USDT" } = {}) {
  const errors = validateBatch(recipients);
  const issues = policyCheck(recipients, policy);
  const blocks = issues.filter((i) => i.level === "block");
  for (const b of blocks) errors.push(b.text);
  const warnings = leakCheck(recipients).filter(
    (w) => !w.startsWith("No obvious leaks"),
  );
  if (errors.length) return { ok: false, errors, warnings, payload: null };

  const total = batchTotal(recipients);
  const receivers = recipients.map((r) => {
    const micro = parseAmount(r.amount);
    return {
      // addReceiver argument shape: receiver Pay Address + amount in micro-units.
      payAddress: r.payAddress.trim(),
      amount: formatAmount(micro),
      amountMicro: micro.toString(),
      token,
    };
  });

  return {
    ok: true,
    errors: [],
    warnings,
    payload: {
      mode: "preview — dry run, no funds move",
      network: "BNB Smart Chain",
      rail: "AnomaPay shielded pool",
      token,
      // Mint (shield) exactly the batch total; shielding edge is public on-chain.
      mint: { amount: formatAmount(total), amountMicro: total.toString(), token },
      // One atomic shielded transfer; sender, amounts and recipients hidden in-pool.
      transfer: { receivers, receiverCount: receivers.length },
      total: formatAmount(total),
      totalMicro: total.toString(),
      requiresOwnerApproval: issues.some((i) => i.level === "approve"),
      // Docs estimate ~20s proving per resource pair; simple transfer ~60s total.
      provingEstimateSeconds: 20 * Math.max(1, receivers.length),
      sdkCalls: SDK_CALLS,
      liveRequirements: [
        "AnomaPay backend/indexer/Envio credentials (via Heliax)",
        "Organizer wallet funded with " + token + " + gas on BNB Smart Chain",
        "Owner approval if requiresOwnerApproval is true",
      ],
    },
  };
}
