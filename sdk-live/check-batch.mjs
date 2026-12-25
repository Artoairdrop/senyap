// Validate a Senyap batch against the real Anoma App SDK, then print the
// settlement preview payload. Runs fully locally: address validation and
// decoding need no backend. Live submission additionally needs AnomaPay
// backend/indexer credentials from Heliax (see ../docs/sdk-integration.md).
import { isValidPayAddress, decodePayAddress } from "@anomaorg/anoma-app-sdk";
import { buildTransferPreview } from "../sdk-adapter.js";

// Same demo batch as the web app; addresses are real-format, keys discarded.
const recipients = [
  { name: "Sari", amount: "50", note: "Creator payout", payAddress: "4LxooHiuHb2Xn9QN3ZUsxhrYDCUHnPoZ3SWBiiZTK6a3h32dsx7MC4Gz6VBkvBzq2W95B3K9JCgvoBDGkogoKPKyd5h4ZJs9fygyvCJg1BZSJmC7vrfnDgMNAC7FqbUe4MQUN3DpmivLya4RetrnmocDBg5bQCWkTkmiLxJZQUKvx8vY8QNbLCrr" },
  { name: "Bimo", amount: "50", note: "Creator payout", payAddress: "3QAHgFPNf6JNAdR9zGLo6N3XgSshhtNtxv52CL5KnGVrqvNdsAKBo3x6zfdnmomjYBcqF7guSCLNTYRT9r5gpiAUDt7rWYyWRV8RHX6j5CFMMpkRiAfzuk23vrCUpaVs6qy2KZUxKjr5tMX1CvBRhjJLcrd47DJF1uQdpPy3CQQ1otjkkwZykCnS" },
  { name: "Rani", amount: "25", note: "Creator payout", payAddress: "48YqAUZMBCjGrXh6trWavCDCBJQiRk1aVG9FomfBsYUHFk5mA3VAPzgW5shbCYMpYnc7bRpjn13QcMMWAdMKAMrSFBTDE9bnX5znAhKPesMfcTQLjCJb24Jvf417vvifriuACb2uavhHW3wiNUXLsgYhsk3ZSg5m1shQxx662FN9fdQ62arqMtUe" },
  { name: "Dimas", amount: "25", note: "Creator payout", payAddress: "3VMwo1f77B9ttzEWnc3F9ozSaH9dCa8kb6k5PUmsgSdj72rNr37K1jPLgd7pA3HqUFVB69wha3a1p3KNGS5UsJHjQahhcPQ5i1tLfy1CMYawMEyAZTh86AxZX6i1HyiMjafLhY122zmBgSPUcwzETH5wPqnFosy5U33oiPV42bt5KhE5sZG36d6a" },
];
const policy = { budget: "500", perPersonCap: "100", approvalThreshold: "200" };

let allValid = true;
for (const r of recipients) {
  const valid = isValidPayAddress(r.payAddress);
  allValid &&= valid;
  const keys = valid ? Object.keys(decodePayAddress(r.payAddress)).length : 0;
  console.log(`${r.name}: isValidPayAddress=${valid}, decoded public keys=${keys}`);
}
if (!allValid) { console.error("Batch contains an invalid Pay Address."); process.exit(1); }

const { ok, errors, payload } = buildTransferPreview(recipients, policy);
if (!ok) { console.error("Preview refused:", errors); process.exit(1); }
console.log("\nSettlement preview (dry run, no funds move):");
console.log(JSON.stringify({ ...payload, transfer: { receiverCount: payload.transfer.receiverCount } }, null, 2));
