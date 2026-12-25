// Generate a fresh AnomaPay Pay Address with the real Anoma App SDK.
// The keyring is ephemeral and never printed or stored: this proves the
// address format Senyap plans against, it does not create a usable wallet.
// A real recipient generates their keyring in their own wallet/passkey flow
// and shares only the Pay Address.
import {
  createUserKeyring, getPayAddressFromKeyring, isValidPayAddress, decodePayAddress,
} from "@anomaorg/anoma-app-sdk";

const payAddress = getPayAddressFromKeyring(createUserKeyring());
console.log("Pay Address:", payAddress);
console.log("Length:", payAddress.length, "chars");
console.log("isValidPayAddress:", isValidPayAddress(payAddress));
console.log("Decodes to:", Object.keys(decodePayAddress(payAddress)).join(", "));
