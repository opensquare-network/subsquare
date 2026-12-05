import { useEffect, useState } from "react";
import { isNil } from "lodash-es";
import { useRelayChainApi } from "next-common/context/relayChain";
import { useRelayChainBlockApi } from "next-common/context/relayChain/blockApi";
import {
  useReferendumVotingFinishIndexer,
  useReferendaIsVoting,
} from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import { isBeforeAhm } from "next-common/hooks/useCompatibleMigrationHeight";
import { getParachainsBlockNumber } from "./getParachainsBlockNumber";
import { getParachainApi } from "./getParachainApi";
import { convertDecodedCallToViewData } from "./useRelayChainCallDecode";

const parachainApiMap = new Map();

function cacheParachainApi(parachainIdNumber, blockHeight) {
  const cacheKey = `${parachainIdNumber}-${blockHeight ?? "latest"}`;
  if (!parachainApiMap.has(cacheKey)) {
    const parachainApi = getParachainApi(parachainIdNumber, blockHeight);
    parachainApiMap.set(cacheKey, parachainApi);
  }
  return parachainApiMap.get(cacheKey);
}

function decodeXcmCalls(api, bytesArr) {
  if (!api) {
    return [];
  }

  const decodes = [];
  for (const bytes of bytesArr) {
    const raw = api.registry?.createType("Call", bytes);
    if (raw) {
      decodes.push({ json: convertDecodedCallToViewData(raw), raw });
    }
  }
  return decodes;
}

export function useCrossChainCallDecode(items = [], relayChainBlockNumber) {
  const relayApi = useRelayChainApi();
  const relayBlockApi = useRelayChainBlockApi();
  const finishIndexer = useReferendumVotingFinishIndexer();
  const isVoting = useReferendaIsVoting();
  const finishBlockHeight = finishIndexer?.blockHeight;
  const needConvertHeight =
    !isVoting && isAssetHubMigrated() && !isBeforeAhm(finishIndexer);

  const [results, setResults] = useState([]);

  useEffect(() => {
    let cancelled = false;

    async function decodeAll() {
      const decoded = [];

      for (const item of items) {
        if (item.type === "local") {
          decoded.push({
            item,
            decodes: [
              {
                json: convertDecodedCallToViewData(item.call),
                raw: item.call,
              },
            ],
          });
          continue;
        }

        let decodes = [];
        let pending = false;

        if (item.dest.kind === "relay") {
          if (!relayBlockApi) {
            pending = true;
          } else {
            decodes = decodeXcmCalls(relayBlockApi, item.bytesArr);
          }
        } else if (item.dest.kind === "parachain") {
          if (!relayApi) {
            pending = true;
          } else {
            try {
              let blockHeightOrHash = !isVoting ? finishBlockHeight : null;
              if (needConvertHeight) {
                if (isNil(relayChainBlockNumber)) {
                  pending = true;
                } else {
                  blockHeightOrHash = relayChainBlockNumber;
                }
              }

              if (!pending) {
                const parachainIdNumber = item.dest.paraId.toNumber();
                const parachainBlock = await getParachainsBlockNumber(
                  relayApi,
                  parachainIdNumber,
                  blockHeightOrHash,
                );
                const parachainApi = (
                  await cacheParachainApi(
                    parachainIdNumber,
                    parachainBlock?.toNumber(),
                  )
                )?.api;
                decodes = decodeXcmCalls(parachainApi, item.bytesArr);
              }
            } catch (e) {
              console.error(e);
            }
          }
        }

        decoded.push({ item, decodes, pending });
      }

      if (!cancelled) {
        setResults(decoded);
      }
    }

    if (items.length) {
      decodeAll();
    }

    return () => {
      cancelled = true;
    };
  }, [
    items,
    relayBlockApi,
    relayApi,
    needConvertHeight,
    relayChainBlockNumber,
    finishBlockHeight,
    isVoting,
  ]);

  useEffect(() => {
    return () => {
      parachainApiMap.forEach(async (parachainApi) => {
        (await parachainApi)?.disconnect();
      });
      parachainApiMap.clear();
    };
  }, []);

  return results;
}
