import { backendApi } from "next-common/services/nextApi";
import getResult from "./getResult";

export async function fetchMultisigAddress(address) {
  const response = await backendApi.fetch(`/multisig/addresses/${address}`);
  return getResult(response, "Failed to load multisig address") ?? null;
}

export async function fetchSignatoryMultisigs(address) {
  const response = await backendApi.fetch(
    `/multisig/signatories/${address}/addresses`,
  );
  const multisigAddresses =
    getResult(response, "Failed to load signatory multisig") ?? [];
  return { multisigAddresses, total: multisigAddresses.length };
}
