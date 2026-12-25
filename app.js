import {
  validateBatch, batchTotal, formatAmount, policyCheck,
  leakCheck, observerView, receiptPayload, parseCsv,
} from "./logic.js";

const $ = (id) => document.getElementById(id);
const demoAddr = (c) => c.repeat(180);
let recipients = [];
let view = "public";

function loadDemo() {
  recipients = [
    { name: "Sari", payAddress: demoAddr("A"), amount: "50", note: "Creator payout" },
    { name: "Bimo", payAddress: demoAddr("B"), amount: "50", note: "Creator payout" },
    { name: "Rani", payAddress: demoAddr("C"), amount: "25", note: "Creator payout" },
    { name: "Dimas", payAddress: demoAddr("D"), amount: "25", note: "Creator payout" },
  ];
  render();
}

function render() {
  $("rows").innerHTML = recipients.map((r, i) => `
    <tr>
      <td><input data-i="${i}" data-k="name" value="${escapeHtml(r.name)}"></td>
      <td><input class="addr" data-i="${i}" data-k="payAddress" value="${escapeHtml(r.payAddress)}" placeholder="AnomaPay Pay Address"></td>
      <td><input data-i="${i}" data-k="amount" inputmode="decimal" value="${escapeHtml(r.amount)}"></td>
      <td><input data-i="${i}" data-k="note" value="${escapeHtml(r.note)}"></td>
      <td><button data-del="${i}" aria-label="Remove">×</button></td>
    </tr>`).join("");
  $("receiptFor").innerHTML = recipients.map((r, i) =>
    `<option value="${i}">${escapeHtml(r.name || "Row " + (i + 1))}</option>`).join("");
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

loadDemo();
