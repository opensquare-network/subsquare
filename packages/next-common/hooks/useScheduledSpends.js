import { useCallback, useRef } from "react";
import { useContextPapi } from "next-common/context/papi";
import useSchedulerQuery from "./useSchedulerQuery";
import treasuryPallets, {
  getTreasuryPapiPallet,
} from "next-common/utils/treasury/pallets";
import {
  metadata as metadataCodec,
  unifyMetadata,
} from "@polkadot-api/substrate-bindings";

const treasuryPallet = getTreasuryPapiPallet(treasuryPallets.standard);

function isSpendAssetCall(decoded) {
  return decoded?.type === treasuryPallet && decoded?.value?.type === "spend";
}

function isSpendLocalCall(decoded) {
  return (
    decoded?.type === treasuryPallet && decoded?.value?.type === "spend_local"
  );
}

function extractSpendAssetInfo(decoded) {
  const args = decoded.value.value;
  return {
    isSpendLocal: false,
    assetKind: args.asset_kind,
    amount: args.amount.toString(),
    beneficiary: args.beneficiary,
    validFrom: args.valid_from === undefined ? null : Number(args.valid_from),
  };
}

function extractSpendLocalInfo(decoded) {
  const args = decoded.value.value;
  return {
    isSpendLocal: true,
    amount: args.amount.toString(),
    beneficiary: args.beneficiary,
  };
}

function collectSpends(decoded, depth = 0) {
  const results = [];

  function traverse(decoded, depth) {
    if (!decoded?.type || decoded.value === undefined || depth > 20) return;

    const palletType = decoded.type;
    const inner = decoded.value; // { type: callName, value: args }
    if (!inner?.type) return;

    const callName = inner.type;
    const args = inner.value;

    if (isSpendAssetCall(decoded)) {
      results.push(extractSpendAssetInfo(decoded));
    } else if (isSpendLocalCall(decoded)) {
      results.push(extractSpendLocalInfo(decoded));
    }

    if (
      palletType === "Utility" &&
      (callName === "batch" ||
        callName === "batch_all" ||
        callName === "force_batch")
    ) {
      for (const call of args?.calls ?? []) traverse(call, depth + 1);
    } else if (palletType === "Proxy" && callName === "proxy") {
      traverse(args?.call, depth + 1);
    } else if (palletType === "Sudo" && callName === "sudo") {
      traverse(args?.call, depth + 1);
    } else if (
      palletType === "Scheduler" &&
      (callName === "schedule" ||
        callName === "schedule_named" ||
        callName === "schedule_after" ||
        callName === "schedule_named_after")
    ) {
      traverse(args?.call, depth + 1);
    }
  }

  traverse(decoded, depth);
  return results;
}

async function buildCallCodec(client, blockHash, signal) {
  const { getDynamicBuilder, getLookupFn } = await import(
    "@polkadot-api/metadata-builders"
  );
  if (signal.aborted) return;
  const metadataRaw = await client._request(
    "state_getMetadata",
    blockHash ? [blockHash] : [],
  );
  if (signal.aborted) return;
  const metadata = unifyMetadata(metadataCodec.dec(metadataRaw));
  const lookup = getLookupFn(metadata);
  const dynamicBuilder = getDynamicBuilder(lookup);
  return dynamicBuilder.buildDefinition(lookup.call);
}

export default function useScheduledSpends(agendas, agendasLoading) {
  const { api, client, blockHash } = useContextPapi();

  const codecCacheRef = useRef(null);

  const query = useCallback(
    async (signal) => {
      if (!agendas.some((entry) => entry.call)) return [];
      const cached = codecCacheRef.current;
      if (cached?.client !== client || cached.blockHash !== blockHash) {
        const codec = await buildCallCodec(client, blockHash, signal);
        if (signal.aborted) return [];
        codecCacheRef.current = { client, blockHash, codec };
      }
      const callCodec = codecCacheRef.current.codec;

      const results = [];

      for (const entry of agendas) {
        const { call, blockNumber } = entry;
        if (!call) continue;

        let callBytes = null;

        if (call.type === "Inline") {
          callBytes = call.value;
        } else if (call.type === "Lookup") {
          const { hash, len } = call.value;
          try {
            const storage = api.query.Preimage.PreimageFor;
            callBytes = blockHash
              ? await storage.getValue([hash, len])
              : await storage.getValue([hash, len], { signal });
            if (signal.aborted) return [];
          } catch (e) {
            if (signal.aborted) return [];
            console.error(
              "useScheduledSpends: failed to fetch preimage",
              hash,
              e,
            );
          }
        }

        if (!callBytes) continue;

        try {
          const decoded = callCodec.dec(callBytes);
          for (const spend of collectSpends(decoded)) {
            results.push({ ...spend, scheduledBlock: blockNumber });
          }
        } catch (e) {
          console.error("useScheduledSpends: failed to decode call", e);
        }
      }

      return results;
    },
    [agendas, api, client, blockHash],
  );

  const result = useSchedulerQuery(
    !agendasLoading && client && api ? query : null,
  );
  return { ...result, count: result.data.length };
}
