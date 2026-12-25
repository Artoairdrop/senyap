# Senyap — Private Payout Agent

**Pay your people privately. Prove it selectively.**

**Live demo:** https://artoairdrop.github.io/senyap/ ·
**Code:** https://github.com/Artoairdrop/senyap

Senyap is a payout agent for creators and communities, built for the
**BNB Chain Privacy Hackathon — AnomaPay track** ($10,000 pool, submissions close
15 Jan 2027, 23:59 UTC).

![Senyap batch planner and agent mandate](docs/screenshot-batch.svg)

## The problem

Creator and community payouts on a public chain expose everything: who got paid,
how much, and when. A public payout list becomes a salary table nobody agreed to publish.
Private payment rails exist — AnomaPay shielded transfers on BNB Smart Chain hide sender,
amount and recipient inside the shielded pool — but organizers still plan batches in
spreadsheets, with no guardrails, no leak awareness, and no way to prove one payout
without exposing the rest.

## What Senyap does

1. **Batch planner** — recipients by AnomaPay Pay Address, exact integer money math
   (micro-units, no float drift), row-level validation, CSV import from a spreadsheet.
2. **Agent mandate** — the payout agent may only act inside owner-set limits:
   budget cap, per-person cap, and an approval threshold above which a human must say yes.
3. **Privacy leak check** — flags Pay Address reuse, unique-amount fingerprinting,
   names in public notes, and batches of one with no crowd to hide in.
4. **Who-sees-what view** — public vs recipient vs organizer, in plain language,
   faithful to AnomaPay's guarantees: shielding/unshielding edges are public,
   transfers inside the pool are visible only to the parties.
5. **Selective-disclosure receipt** — a SHA-256 hashed receipt proving one payout
   to an accountant/sponsor/auditor without revealing other recipients.
6. **Settlement preview (SDK dry run)** — `sdk-adapter.js` maps a validated batch to
   the exact Anoma App SDK call shape (shield the total → one atomic shielded transfer,
   one `addReceiver` entry per recipient), validates Pay Addresses, amounts and the
   mandate, and prints the payload. Preview only: no network, no keys, no funds move.

![Privacy leak check and who-sees-what](docs/screenshot-leak-check.svg)

![Selective-disclosure receipt](docs/screenshot-receipt.svg)

## Honest scope

This prototype runs the planning, guardrail, leak-check, receipt and SDK-preview
layers locally, with unit tests. It does **not** move funds yet. Live settlement plugs
into the Anoma App SDK (`@anomaorg/anoma-app-sdk`): mint (shield) → shielded transfer
with multiple receivers → burn (unshield), gated on AnomaPay backend/indexer
credentials from Heliax and the organizer's explicit approval. The exact integration
path is in `docs/sdk-integration.md`; the privacy model and its limits are in
`docs/privacy-model.md`.

## Run it

```bash
npm test          # 12 unit tests: core logic + SDK adapter preview
npm run serve     # http://localhost:4173
```

No dependencies, no build step. `logic.js` is pure and DOM-free;
`sdk-adapter.js` is the tested dry-run mapping onto the Anoma App SDK;
`app.js` is only the UI wiring.

The demo Pay Addresses are real-format, generated with the Anoma App SDK
(`createUserKeyring` → `getPayAddressFromKeyring`); their keyrings were
discarded, so nobody can receive at them. `sdk-live/` runs the real SDK
locally — keyring/Pay Address generation, `isValidPayAddress`/`decodePayAddress`
validation of the demo batch, and the settlement preview — no credentials,
no network, no funds. See `sdk-live/README.md`.

## Why it fits the AnomaPay track

The track asks for projects that make onchain privacy easier to use or understand,
and names private payouts for businesses, creators and communities, plus AI agents
that can send/receive private payments. Senyap is both: an agent with a mandate,
paying a community through AnomaPay, with the privacy explained on the decision screen.

## License

MIT — see `LICENSE`.
