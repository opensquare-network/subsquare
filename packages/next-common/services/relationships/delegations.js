import { backendApi } from "next-common/services/nextApi";
import getResult from "./getResult";
import groupDelegationRows from "./groupDelegationRows";

export async function fetchDelegated(address) {
  const response = await backendApi.fetch(
    `/users/${address}/referenda/delegated`,
  );
  const rows = getResult(response, "Failed to load delegated accounts") ?? [];
  return groupDelegationRows(rows, "delegatee");
}

export async function fetchDelegators(address) {
  const response = await backendApi.fetch(
    `users/${address}/referenda/delegators`,
  );
  const rows = getResult(response, "Failed to load delegator accounts") ?? [];
  return groupDelegationRows(rows, "account");
}
