# SDK integration path (live settlement)

Prototype today: local planning/guardrails/leak-check/receipts, unit-tested.
Live settlement is a config-gated adapter, not a rewrite.

Already in the repo: `sdk-adapter.js` implements the mapping below as a
**dry-run preview** (`buildTransferPreview`, unit-tested in
`tests/sdk-adapter.test.js`, wired to section 6 of the app). It validates the
batch and mandate, refuses blocked batches, flags owner approval, surfaces leak
warnings, and emits the exact mint + multi-receiver payload (micro-unit amounts,
receivers summing exactly to the mint). It makes no network calls and holds no
keys — live submission is the only step left once credentials arrive.

## Prerequisites (from docs.anoma.net/build-simple-app)

- `npm install @anomaorg/anoma-app-sdk wagmi viem` (Node >= 22)
- Access to AnomaPay backend, indexer and Envio endpoints — credentials via Heliax.
  This is the one external dependency; request it during the hackathon.
- A funded BNB Smart Chain wallet for the organizer (USDT/USDC + gas), used only
  with the owner's explicit approval and smallest test amount first.

## Mapping Senyap → SDK

| Senyap step | SDK surface |
|---|---|
| Validate recipient | `isValidPayAddress`, `decodePayAddress` |
| Organizer identity | `createUserKeyring` / passkey keyring, `getPayAddressFromKeyring` |
| Register discovery keys | `IndexerClient.addKeys` |
| Shield the batch budget | `TransferBuilder.client.createMintResources` + Permit2 signature + `buildMintParameters` |
| Pay the batch atomically | `ParametersDraftResolver.addReceiver` per recipient (multiple receivers, one transaction) |
| Fee + wait estimate | `TransferBackendClient.estimateFee`, `statsQueue`, ~20s proving per resource pair |
| Submit + track | `TransferBackendClient.transfer`, `transactionStatus` |
| Recipient unshields | burn flow back to their EVM wallet |

## Safety rules carried over from the prototype

- The mandate check runs before any SDK call; over-threshold batches need owner approval.
- The leak check runs before submission; warnings are shown, never silently ignored.
- Keyring material is private-key material: session-only storage, never transmitted,
  never committed to the repo.
- Demo data uses placeholder Pay Addresses and is labelled as such everywhere.
