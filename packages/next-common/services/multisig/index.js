import { encodeAddress } from "@polkadot/util-crypto";
import { backendApi } from "next-common/services/nextApi";
import getChainSettings from "next-common/utils/consts/settings";
import { CHAIN } from "next-common/utils/constants";
import getMultisigApiUrl, { getRelayChainMultisigApiUrl } from "./url";
import getMultisigsQuery, {
  ALL_MULTISIGS_QUERY,
  getMultisigAddressesQuery,
  getMultisigAddressTotalQuery,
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

async function requestAddresses(apiUrl, query, signal) {
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  const { result, error } = await backendApi.fetch(
    apiUrl,
    {},
    {
      signal,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ extensions: {}, operationName: "MyQuery", query }),
    },
  );
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  const failure = error || result?.errors?.[0];
  if (failure) throw new Error(failure.message || "Failed to load multisigs");
  const data = result?.data?.multisigAddresses;
  if (!Number.isSafeInteger(data?.total) || data.total < 0) {
    throw new Error("Invalid multisig total");
  }
  return data;
}

function getAddressSources(chain, address) {
  if (
    !chain ||
    !address?.trim() ||
    !getChainSettings(chain)?.multisigApiPrefix
  ) {
    return [];
  }
  return [getMultisigApiUrl(chain), getRelayChainMultisigApiUrl(chain)].filter(
    Boolean,
  );
}

export async function hasExplorerMultisig(chain, address, signal) {
  for (const url of getAddressSources(chain, address)) {
    const { total } = await requestAddresses(
      url,
      getMultisigAddressTotalQuery(address),
      signal,
    );
    if (total > 0) return true;
  }
  return false;
}

export async function fetchMultisigAddresses(
  apiUrl,
  address,
  page = 1,
  pageSize = 10,
  signal,
) {
  const query = getMultisigAddressesQuery(address, page, pageSize);
  const multisigAddresses = await requestAddresses(apiUrl, query, signal);
  return { result: { data: { multisigAddresses } } };
}

const PAGE_SIZE = 100;

async function fetchSourceAddresses(url, address, signal) {
  const records = new Map();
  let total;
  for (let page = 1; ; page++) {
    const { result } = await fetchMultisigAddresses(
      url,
      address,
      page,
      PAGE_SIZE,
      signal,
    );
    const data = result.data.multisigAddresses;
    const items = data.multisigAddresses;
    const offset = (page - 1) * PAGE_SIZE;
    total ??= data.total;
    if (
      data.total !== total ||
      data.offset !== offset ||
      !Array.isArray(items) ||
      items.length !== Math.min(PAGE_SIZE, total - offset)
    ) {
      throw new Error("Invalid multisig page");
    }
    const previousSize = records.size;
    for (const item of items) {
      const key = encodeAddress(item.address, 42);
      if (!records.has(key)) records.set(key, item);
    }
    if (items.length && records.size === previousSize) {
      throw new Error("Repeated multisig page");
    }
    if (offset + items.length === total) return records;
  }
}

export async function fetchMergedMultisigAddresses(chain, address, signal) {
  const urls = getAddressSources(chain, address);
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener("abort", abort);
  let sources;
  try {
    sources = await Promise.all(
      urls.map((url) => fetchSourceAddresses(url, address, controller.signal)),
    );
  } catch (error) {
    // A partial list cannot be used. Stop paging the other source too.
    controller.abort();
    throw error;
  } finally {
    signal?.removeEventListener("abort", abort);
  }
  // Asset Hub comes first, regardless of which source finished first.
  const records = new Map();
  for (const source of sources) {
    for (const [key, item] of source) {
      if (!records.has(key)) records.set(key, item);
    }
  }
  const allMergedAddresses = [...records.values()];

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
