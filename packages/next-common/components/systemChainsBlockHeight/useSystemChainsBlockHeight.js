import { usePeopleApi, getPeopleChain } from "next-common/context/people/api";
import { getCoretimeChain } from "next-common/context/coretime/api";
import { useRelayChainLatestHeight } from "next-common/hooks/relayScanHeight";
import useChainOrScanHeight from "next-common/hooks/height";
import { useState, useMemo } from "react";
import useBestHeight from "next-common/hooks/chain/useBestHeight";
import { useChain } from "next-common/context/chain";
import { useChainSettings } from "next-common/context/chain";
import { useAssetHubChain } from "next-common/hooks/useAssetHubChain";
import { useSubScanHeightStream } from "next-common/hooks/scanHeight/useSubScanHeightStream";
import getChainSettings from "next-common/utils/consts/settings";

export function useHasCoretime() {
  const { modules } = useChainSettings();

  return !!modules?.coretime;
}

export function usePeopleBlockHeight() {
  return useBestHeight(usePeopleApi());
}

export function useCoretimeBlockHeight() {
  const chain = useChain();
  const hasCoretime = useHasCoretime();
  const [coretimeScanHeight, setCoretimeScanHeight] = useState(null);

  const interval = useMemo(() => {
    if (!hasCoretime) {
      return null;
    }

    const coretimeChain = getCoretimeChain(chain);
    const blockTime = getChainSettings(coretimeChain)?.blockTime;
    return parseInt(blockTime) || 12000;
  }, [chain, hasCoretime]);

  useSubScanHeightStream({
    url: `stream/coretime-chain-height?interval=${interval}`,
    timeout: 10 * interval,
    callback: setCoretimeScanHeight,
    enabled: hasCoretime,
  });

  return coretimeScanHeight;
}

export default function useSystemChainsBlockHeight() {
  const relayBlockHeight = useRelayChainLatestHeight();
  const assetHubBlockHeight = useChainOrScanHeight();
  const peopleBlockHeight = usePeopleBlockHeight();
  const coretimeBlockHeight = useCoretimeBlockHeight();
  const chain = useChain();
  const hasCoretime = useHasCoretime();
  const assetHubChain = useAssetHubChain();

  return useMemo(() => {
    const chains = [
      {
        network: "Relay Chain",
        chain,
        height: relayBlockHeight,
      },
      {
        network: "Asset Hub",
        chain: assetHubChain,
        height: assetHubBlockHeight,
      },
      {
        network: "People",
        chain: getPeopleChain(chain),
        height: peopleBlockHeight,
      },
    ];

    if (hasCoretime) {
      chains.push({
        network: "Coretime",
        chain: getCoretimeChain(chain),
        height: coretimeBlockHeight,
      });
    }

    return chains;
  }, [
    chain,
    relayBlockHeight,
    assetHubChain,
    assetHubBlockHeight,
    peopleBlockHeight,
    coretimeBlockHeight,
    hasCoretime,
  ]);
}
