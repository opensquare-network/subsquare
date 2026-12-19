import { useEffect, useMemo, useState } from "react";
import { useChain } from "next-common/context/chain";
import { useContextPapi } from "next-common/context/papi";
import { isNil, memoize } from "lodash-es";
import getChainSettings from "next-common/utils/consts/settings";
import { CHAIN } from "next-common/utils/constants";
import { fetchMultisigAddress } from "next-common/hooks/useMultisigAddress";
import { isKusamaChain, isPolkadotChain } from "next-common/utils/chain";
import getMultisigApiUrl from "next-common/services/multisig/url";

const EMPTY_RESULT = {
  badge: "",
  signatories: [],
  threshold: undefined,
};

function transformMultisigAddressData(multisigAddress) {
  if (!multisigAddress) {
    return EMPTY_RESULT;
  }

  const signatoriesList = multisigAddress?.signatories || [];
  const threshold = multisigAddress?.threshold;
  const badgeCount =
    threshold && signatoriesList.length > 0
      ? `${threshold}/${signatoriesList.length}`
      : "";

  return {
    badge: badgeCount,
    signatories: signatoriesList,
    threshold,
  };
}

export async function fetchMultisigDataFromGraphql(address, chain = CHAIN) {
  const { multisigApiPrefix } = getChainSettings(chain);
  if (isNil(address) || !multisigApiPrefix) {
    return EMPTY_RESULT;
  }

  try {
    const response = await fetch(getMultisigApiUrl(chain), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        operationName: "GetMultisigAddress",
        variables: { account: address },
        query: `query GetMultisigAddress($account: String!) {
                multisigAddress(account: $account) {
                  signatories
                  threshold
                }
              }`,
      }),
    });

    if (!response.ok) {
      throw new Error(response.statusText);
    }

    const result = await response.json();
    const { multisigAddress = {} } = result?.data || {};

    return transformMultisigAddressData(multisigAddress);
  } catch (error) {
    console.error("Error fetching multisig data from GraphQL:", error);
    return EMPTY_RESULT;
  }
}

export async function fetchMultisigData(address, chain = CHAIN) {
  if (isNil(address)) {
    return EMPTY_RESULT;
  }

  try {
    if (isKusamaChain(chain) || isPolkadotChain(chain)) {
      const result = await fetchMultisigAddress(address);
      return transformMultisigAddressData(result);
    }

    return fetchMultisigDataFromGraphql(address, chain);
  } catch (error) {
    console.error("Error fetching multisig data from Backend API:", error);
    return EMPTY_RESULT;
  }
}

// The metadata and recursive sidebar share promises for this curator only.
// Keep each read lazy: a direct multisig needs no proxy lookup on a card.
export function useCuratorReads(shared, curator) {
  const chain = useChain();
  const { api, client, blockHash } = useContextPapi();

  return useMemo(() => {
    if (
      shared &&
      shared.api === api &&
      shared.client === client &&
      shared.blockHash === blockHash &&
      shared.chain === chain
    ) {
      return shared;
    }

    return {
      curator,
      api,
      client,
      blockHash,
      chain,
      multisig: memoize((address) => fetchMultisigData(address, chain)),
      proxies: memoize(async (address) => {
        if (!api || isNil(address)) return [];
        const data = await api.query.Proxy.Proxies.getValue(address);
        return data?.[0] || [];
      }),
    };
  }, [shared, curator, api, client, blockHash, chain]);
}

const EMPTY_PARAMS = {
  badge: null,
  signatories: [],
  delegateAddress: "",
  error: null,
};

export function useCuratorMultisigAddress(address) {
  const reads = useCuratorReads(null, address);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (isNil(address)) return;
    let cancelled = false;

    async function loadData() {
      try {
        let { badge, signatories } = await reads.multisig(address);
        let delegateAddress = "";
        if (!cancelled && !signatories.length && reads.api) {
          const proxies = await reads.proxies(address);
          if (!cancelled && proxies.length === 1) {
            delegateAddress = proxies[0]?.delegate || "";
            setResult({ reads, address, delegateAddress, loading: true });
            const delegate = await reads.multisig(delegateAddress);
            if (delegate.signatories.length) {
              badge = delegate.badge;
              signatories = delegate.signatories;
            }
          }
        }
        if (!cancelled)
          setResult({
            reads,
            address,
            badge,
            signatories,
            delegateAddress,
            loading: false,
          });
      } catch (error) {
        if (!cancelled) setResult({ reads, address, error, loading: false });
      }
    }

    loadData();
    return () => {
      cancelled = true;
    };
  }, [address, reads]);

  return result?.reads === reads && result.address === address
    ? { ...EMPTY_PARAMS, ...result }
    : { ...EMPTY_PARAMS, reads, loading: !isNil(address) };
}
