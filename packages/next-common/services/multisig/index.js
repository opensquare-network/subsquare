import { backendApi } from "next-common/services/nextApi";
import getChainSettings from "next-common/utils/consts/settings";
import { CHAIN } from "next-common/utils/constants";
import getMultisigApiUrl, { getRelayChainMultisigApiUrl } from "./url";
import getMultisigsQuery, {
  ALL_MULTISIGS_QUERY,
  getMultisigAddressesQuery,
  getMultisigsCountQuery,
  normalizeProfileMultisigSummary,
  PROFILE_MULTISIGS_QUERY,
} from "./query";

async function fetchMultisigGraphql(body, { signal } = {}) {
  const { multisigApiPrefix } = getChainSettings(CHAIN);
  if (!multisigApiPrefix) {
    return null;
  }

  const response = await fetch(getMultisigApiUrl(CHAIN), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    signal,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(response.statusText);
  }

  const result = await response.json();
  if (result?.errors?.length) {
    throw new Error(result.errors[0].message);
  }

  return result?.data;
}

export async function fetchProfileMultisigsData(address, { signal } = {}) {
  const data = await fetchMultisigGraphql(
    {
      operationName: "GetProfileMultisigs",
      variables: { address },
      query: PROFILE_MULTISIGS_QUERY,
    },
    { signal },
  );

  return {
    summary: normalizeProfileMultisigSummary(data?.multisigAddress),
    activeCountAsMultisig: data?.asMultisig?.total ?? 0,
    activeCountAsSignatory: data?.asSignatory?.total ?? 0,
  };
}

export async function fetchAllMultisigs({
  search = "",
  queryType = "multisig",
  offset = 0,
  limit = 10,
  signal,
} = {}) {
  const data = await fetchMultisigGraphql(
    {
      operationName: "GetAllMultisigs",
      variables: {
        account: queryType === "multisig" ? search : "",
        signatory: queryType === "signatory" ? search : "",
        offset,
        limit,
      },
      query: ALL_MULTISIGS_QUERY,
    },
    { signal },
  );

  return data?.multisigs ?? null;
}

export default async function fetchMultisigs(
  chain,
  address,
  page = 1,
  pageSize = 15,
  signal,
) {
  // todo: use @apollo/client to query graphql data
  return await backendApi.fetch(
    getMultisigApiUrl(chain),
    {},
    {
      signal,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        extensions: {},
        operationName: "MyQuery",
        query: getMultisigsQuery(address, page, pageSize),
      }),
    },
  );
}

export async function fetchMultisigsCount(chain, address, signal) {
  return await backendApi.fetch(
    getMultisigApiUrl(chain),
    {},
    {
      signal,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        extensions: {},
        operationName: "MyQuery",
        query: getMultisigsCountQuery(address),
      }),
    },
  );
}

export async function fetchMultisigAddresses(
  apiUrl,
  address,
  page = 1,
  pageSize = 10,
) {
  return await backendApi.fetch(
    apiUrl,
    {},
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        extensions: {},
        operationName: "MyQuery",
        query: getMultisigAddressesQuery(address, page, pageSize),
      }),
    },
  );
}

export async function fetchMergedMultisigAddresses(chain, address) {
  const relayChainApiUrl = getRelayChainMultisigApiUrl(chain);
  const assethubApiUrl = getMultisigApiUrl(chain);

  const [relayChainResult, assethubResult] = await Promise.all([
    fetchMultisigAddresses(relayChainApiUrl, address, 1, 100),
    fetchMultisigAddresses(assethubApiUrl, address, 1, 100),
  ]);

  const relayChainAddresses =
    relayChainResult?.result?.data?.multisigAddresses?.multisigAddresses || [];
  const assethubAddresses =
    assethubResult?.result?.data?.multisigAddresses?.multisigAddresses || [];

  const addressMap = new Map();
  assethubAddresses?.forEach((item) => {
    addressMap.set(item.address, item);
  });

  relayChainAddresses?.forEach((item) => {
    if (addressMap.has(item.address)) {
      return;
    }

    addressMap.set(item.address, item);
  });

  const allMergedAddresses = Array.from(addressMap.values());

  return {
    result: {
      data: {
        multisigAddresses: {
          multisigAddresses: allMergedAddresses,
          total: allMergedAddresses.length,
        },
      },
    },
  };
}
