import { backendApi } from "next-common/services/nextApi";
import getResult from "./getResult";

export const EMPTY_IDENTITY = { subs: [], info: undefined };

export async function fetchRelationshipIdentity(chain, address) {
  const response = await backendApi.fetch(
    `https://id2.statescan.io/${chain}/identity/${address}`,
  );
  // Statescan returns No Content for accounts with no identity record.
  if (response?.error?.status === 204) {
    return EMPTY_IDENTITY;
  }

  const { subs = [], info } =
    getResult(response, "Failed to load identity info") ?? {};
  return { subs, info };
}
