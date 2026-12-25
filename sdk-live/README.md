# Senyap × Anoma App SDK (local, real)

The web app stays zero-dependency. This folder proves the SDK side with the
real `@anomaorg/anoma-app-sdk` (pinned 2.0.1, Node ≥ 22):

```bash
cd sdk-live
npm install
npm run demo         # validate the demo batch with isValidPayAddress/decodePayAddress,
                     # then print the settlement preview payload
npm run new-address  # createUserKeyring → getPayAddressFromKeyring, validated + decoded
```

What runs today, locally, with no credentials: keyring creation, Pay Address
generation/validation/decoding, and Senyap's tested batch→payload mapping
(`../sdk-adapter.js`). The demo Pay Addresses in the web app were generated
exactly this way; their keyrings were discarded, so nobody can receive at them.

What still needs Heliax: AnomaPay backend/indexer/Envio credentials for live
mint → shielded transfer → burn submission. See `../docs/sdk-integration.md`.
No funds move in anything in this folder, and no key material is printed or stored.
