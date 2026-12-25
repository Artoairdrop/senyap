# Privacy model — what Senyap claims, and what it does not

Based on Anoma's official documentation (docs.anoma.net/anoma-pay-introduction,
docs.anoma.net/transfers, docs.anoma.net/sdk-overview).

## AnomaPay guarantees Senyap relies on

- AnomaPay is a privacy-preserving payments network enabling shielded transfers of
  ERC-20 tokens on EVM chains; V1 is live on BNB Smart Chain among others,
  supporting USDC, USDT and more.
- Assets are shielded into a pool (mint), transferred shielded-to-shielded, and
  unshielded back to an EVM wallet (burn).
- Inside the pool, a transfer's sender, amount and recipient are not visible to
  public observers; only the involved parties see it. The total pool balance is public.
- A Pay Address encodes a user's four public keys into one shareable string;
  senders encrypt a new resource to the receiver's keys.
- The SDK supports multiple receivers in a single atomic transfer — the natural
  primitive for a payout batch.

## Edges that stay public (Senyap says this out loud)

- Shielding (mint) and unshielding (burn) are public on-chain events.
- Timing and amounts at those edges can correlate with a payout if the organizer
  shields the exact batch total minutes before paying. Senyap's leak check and
  guidance (shield early, shared amount tiers, fresh Pay Addresses, generic notes)
  exist precisely because the cryptography alone does not fix habits.

## What Senyap adds

- Mandate guardrails so an agent cannot overpay or pay outside owner-set limits.
- Pre-payment leak warnings in plain language.
- Selective disclosure: prove one payout with a hashed receipt, expose nobody else.

## Not claimed

- No anonymity against a global network observer, no protection if a recipient
  publicly links their Pay Address to their identity, and no live settlement in
  this prototype build.
