import { backendApi } from "next-common/services/nextApi";
import getResult from "./getResult";

export async function fetchRelationshipIdentity(chain, address) {
  const response = await backendApi.fetch(
    `https://id2.statescan.io/${chain}/identity/${address}`,
  );
  const { subs = [], info } =
    getResult(response, "Failed to load identity info") ?? {};
  return { subs, info };
}
