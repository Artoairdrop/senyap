import {
  validateBatch, batchTotal, formatAmount, policyCheck,
  leakCheck, observerView, receiptPayload, parseCsv,
} from "./logic.js";
import { buildTransferPreview } from "./sdk-adapter.js";

const $ = (id) => document.getElementById(id);
let recipients = [];
let view = "public";

// Demo Pay Addresses are real-format addresses generated with the Anoma App SDK
// (createUserKeyring + getPayAddressFromKeyring, see sdk-live/). The keyrings
// were discarded immediately — nobody can receive funds at these addresses.
const DEMO = [
  ["Sari", "4LxooHiuHb2Xn9QN3ZUsxhrYDCUHnPoZ3SWBiiZTK6a3h32dsx7MC4Gz6VBkvBzq2W95B3K9JCgvoBDGkogoKPKyd5h4ZJs9fygyvCJg1BZSJmC7vrfnDgMNAC7FqbUe4MQUN3DpmivLya4RetrnmocDBg5bQCWkTkmiLxJZQUKvx8vY8QNbLCrr", "50"],
  ["Bimo", "3QAHgFPNf6JNAdR9zGLo6N3XgSshhtNtxv52CL5KnGVrqvNdsAKBo3x6zfdnmomjYBcqF7guSCLNTYRT9r5gpiAUDt7rWYyWRV8RHX6j5CFMMpkRiAfzuk23vrCUpaVs6qy2KZUxKjr5tMX1CvBRhjJLcrd47DJF1uQdpPy3CQQ1otjkkwZykCnS", "50"],
  ["Rani", "48YqAUZMBCjGrXh6trWavCDCBJQiRk1aVG9FomfBsYUHFk5mA3VAPzgW5shbCYMpYnc7bRpjn13QcMMWAdMKAMrSFBTDE9bnX5znAhKPesMfcTQLjCJb24Jvf417vvifriuACb2uavhHW3wiNUXLsgYhsk3ZSg5m1shQxx662FN9fdQ62arqMtUe", "25"],
  ["Dimas", "3VMwo1f77B9ttzEWnc3F9ozSaH9dCa8kb6k5PUmsgSdj72rNr37K1jPLgd7pA3HqUFVB69wha3a1p3KNGS5UsJHjQahhcPQ5i1tLfy1CMYawMEyAZTh86AxZX6i1HyiMjafLhY122zmBgSPUcwzETH5wPqnFosy5U33oiPV42bt5KhE5sZG36d6a", "25"],
];

function loadDemo() {
  recipients = DEMO.map(([name, payAddress, amount]) =>
    ({ name, payAddress, amount, note: "Creator payout" }));
  render();
}

function render() {
  $("rows").innerHTML = recipients.length ? recipients.map((r, i) => `
    <tr>
      <td><input data-i="${i}" data-k="name" aria-label="Recipient ${i + 1} name" value="${escapeHtml(r.name)}"></td>
      <td><input class="addr" data-i="${i}" data-k="payAddress" aria-label="Recipient ${i + 1} Pay Address" value="${escapeHtml(r.payAddress)}" placeholder="AnomaPay Pay Address"></td>
      <td><input data-i="${i}" data-k="amount" aria-label="Recipient ${i + 1} amount in USDT" inputmode="decimal" value="${escapeHtml(r.amount)}"></td>
      <td><input data-i="${i}" data-k="note" aria-label="Recipient ${i + 1} note" value="${escapeHtml(r.note)}"></td>
      <td><button data-del="${i}" aria-label="Remove recipient ${i + 1}">×</button></td>
    </tr>`).join("")
    : `<tr><td colspan="5" class="empty">No recipients yet — add one, load the demo batch, or import a CSV.</td></tr>`;
  $("receiptFor").innerHTML = recipients.length ? recipients.map((r, i) =>
    `<option value="${i}">${escapeHtml(r.name || "Row " + (i + 1))}</option>`).join("")
    : `<option value="" disabled selected>No recipients</option>`;
  update();
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function update() {
  $("total").textContent = `Total ${formatAmount(batchTotal(recipients))} USDT`;
  $("errors").innerHTML = validateBatch(recipients).map((e) => `<li>${escapeHtml(e)}</li>`).join("");
  const policy = { budget: $("budget").value, perPersonCap: $("perPerson").value, approvalThreshold: $("approval").value };
  $("policy").innerHTML = policyCheck(recipients, policy)
    .map((i) => `<li class="${i.level}">${escapeHtml(i.text)}</li>`).join("");
  $("leaks").innerHTML = leakCheck(recipients).map((w) => `<li>${escapeHtml(w)}</li>`).join("");
  const v = observerView(recipients);
  const lines = view === "recipient"
    ? (recipients[0] ? v.recipient(recipients[0]) : ["Add a recipient first."])
    : v[view];
  $("view").innerHTML = lines.map((l) => `<li>${escapeHtml(l)}</li>`).join("");
}

document.addEventListener("input", (e) => {
  const { i, k } = e.target.dataset || {};
  if (i !== undefined && k) { recipients[Number(i)][k] = e.target.value; update(); }
  if (["budget", "perPerson", "approval"].includes(e.target.id)) update();
});
document.addEventListener("click", (e) => {
  if (e.target.dataset.del !== undefined) { recipients.splice(Number(e.target.dataset.del), 1); render(); }
  if (e.target.dataset.view) {
    view = e.target.dataset.view;
    document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    update();
  }
});
$("add").onclick = () => { recipients.push({ name: "", payAddress: "", amount: "", note: "Creator payout" }); render(); };
$("demo").onclick = loadDemo;
$("importCsv").onclick = () => {
  const { recipients: imported, errors } = parseCsv($("csv").value);
  if (imported.length) recipients = imported;
  render();
  if (errors.length)
    $("errors").innerHTML += errors.map((e) => `<li>${escapeHtml(e)}</li>`).join("");
};
$("receipt").onclick = async () => {
  const r = recipients[Number($("receiptFor").value)];
  if (!r) return;
  const payload = receiptPayload("batch-" + new Date().toISOString().slice(0, 10), r);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const out = $("receiptOut");
  out.hidden = false;
  out.textContent = payload + "\n\nSHA-256: " + hash +
    "\nShare this receipt to prove this one payout. It reveals nothing about other recipients.";
};

$("preview").onclick = () => {
  const policy = { budget: $("budget").value, perPersonCap: $("perPerson").value, approvalThreshold: $("approval").value };
  const { ok, errors, warnings, payload } = buildTransferPreview(recipients, policy);
  const out = $("previewOut");
  out.hidden = false;
  out.textContent = ok
    ? JSON.stringify(payload, null, 2) +
      (warnings.length ? "\n\nLeak warnings (review before paying):\n- " + warnings.join("\n- ") : "")
    : "Cannot preview yet — fix these first:\n- " + errors.join("\n- ");
};

loadDemo();
