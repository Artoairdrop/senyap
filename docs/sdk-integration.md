# SDK integration path (live settlement)

Prototype today: local planning/guardrails/leak-check/receipts, unit-tested.
Live settlement is a config-gated adapter, not a rewrite.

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
