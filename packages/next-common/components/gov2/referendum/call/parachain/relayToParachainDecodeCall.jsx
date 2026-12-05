import { useContext, useMemo } from "react";
import { u8aToHex } from "@polkadot/util";
import { ParachainIconDefault } from "@osn/icons/subsquare";
import { RawCallContext } from "next-common/context/call/raw";
import Row from "next-common/components/listInfo/row";
import ChainIcon from "next-common/components/header/chainIcon";
import Tooltip from "next-common/components/tooltip";
import Copyable from "next-common/components/copyable";
import DecodeCallList from "../decodeList";
import { DecodeCallItem } from "../decodeItem";
import { collectCrossChainCalls } from "next-common/utils/gov2/relayToParachainCall";
import { getParachain } from "next-common/utils/gov2/relayToParachainDecodeSupport";
import { getChainSettingsPolyfill } from "next-common/utils/consts/settingsPolyfill";
import Chains from "next-common/utils/consts/chains";
import { CHAIN } from "next-common/utils/constants";
import { isPolkadotChain } from "next-common/utils/chain";
import { RelayChainBlockApiProvider } from "next-common/context/relayChain/blockApi";
import useReferendumVotingFinishHeight, {
  useReferendaIsVoting,
  useReferendumVotingFinishIndexer,
} from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import { useRelayChainBlockNumber } from "next-common/utils/gov2/useRelayChainBlockNumber";
import { useCrossChainCallDecode } from "next-common/utils/gov2/useCrossChainCallDecode";
import { getLocalChain } from "next-common/utils/gov2/localChain";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import { isBeforeAhm } from "next-common/hooks/useCompatibleMigrationHeight";
import { AssetHubParaId } from "next-common/components/paraChainTeleportPopup/teleportFromRelayChainToParaChain";

function shortenHex(hex) {
  if (!hex || hex.length <= 26) {
    return hex;
  }
  return `${hex.slice(0, 14)}…${hex.slice(-10)}`;
}

function getTargetInfo(item, { localChain, relayChain }) {
  if (item.type === "local") {
    const settings = getChainSettingsPolyfill(localChain);
    const isAssetHub =
      localChain === Chains.polkadotAssetHub ||
      localChain === Chains.kusamaAssetHub;
    return {
      chain: localChain,
      label: settings?.name || localChain,
      tooltip: [
        `Chain Name: ${settings?.name || localChain}`,
        ...(isAssetHub ? [`Chain ID: ${AssetHubParaId}`] : []),
        "Local chain",
      ].join("\n"),
    };
  }

  if (item.dest.kind === "relay") {
    const settings = getChainSettingsPolyfill(relayChain);
    return {
      chain: relayChain,
      label: settings?.name || relayChain,
      tooltip: `Chain Name: ${settings?.name || relayChain}\nRelay chain`,
    };
  }

  if (item.dest.kind === "parachain") {
    const paraId = item.dest.paraId.toNumber();
    const chain = getParachain(paraId);
    if (chain) {
      const settings = getChainSettingsPolyfill(chain);
      return {
        chain,
        label: settings?.name || chain,
        tooltip: `Chain Name: ${settings?.name || chain}\nChain ID: ${paraId}`,
      };
    }
    return {
      chain: null,
      label: `Para ${paraId}`,
      tooltip: `Chain ID: ${paraId}`,
    };
  }

  return {
    chain: null,
    label: "Unknown chain",
    tooltip: "The destination chain could not be identified from the call",
  };
}

function RawCallItem({ beforeElement, label, bytesArr }) {
  return (
    <div className="flex flex-col gap-y-2">
      {bytesArr.map((bytes, index) => {
        const hex = u8aToHex(bytes);
        return (
          <div
            key={index}
            className="flex flex-wrap items-center gap-2 text14Medium"
          >
            {index === 0 ? (
              <div className="flex items-center gap-2">
                {beforeElement}
                <span className="text-textTertiary">·</span>
              </div>
            ) : (
              <span className="w-6" />
            )}
            <span className="text-textPrimary">{label}</span>
            <span className="text-textTertiary">·</span>
            <span className="text-textSecondary">Unable to decode call</span>
            <Copyable className="text12Normal">{shortenHex(hex)}</Copyable>
          </div>
        );
      })}
    </div>
  );
}

function CrossChainCallList({ items, relayChainBlockNumber }) {
  const finishIndexer = useReferendumVotingFinishIndexer();
  const isVoting = useReferendaIsVoting();
  const localChain = getLocalChain(finishIndexer, isVoting);
  const relayChain = isPolkadotChain(CHAIN) ? Chains.polkadot : Chains.kusama;

  const results = useCrossChainCallDecode(items, relayChainBlockNumber);
  const isPending =
    results.length !== items.length || results.some((item) => item.pending);

  const list = [];
  if (isPending) {
    // Until every target is decoded, show the whole target list as pending so
    // users never see a mix of decoded and still-decoding calls.
    for (const item of items) {
      const info = getTargetInfo(item, { localChain, relayChain });
      list.push({ info, pending: true });
    }
  } else {
    for (const { item, decodes } of results) {
      const info = getTargetInfo(item, { localChain, relayChain });

      if (decodes.length) {
        for (const decode of decodes) {
          list.push({ info, decode: decode.json, raw: decode.raw });
        }
        continue;
      }

      // Render the raw call only when the target chain is unknown or the
      // decode failed.
      if (item.type === "xcm" && item.bytesArr.length) {
        list.push({ info, bytesArr: item.bytesArr });
      }
    }
  }

  if (!list.length) {
    return null;
  }

  return (
    <Row
      row={[
        "Cross-chain Call",
        <DecodeCallList
          key="cross-chain-call-list"
          list={list}
          renderItem={({ info, decode, raw, bytesArr, pending }, index) => {
            const beforeElement = (
              <Tooltip
                className="!h-6 block"
                contentClassName="whitespace-pre-wrap"
                content={info.tooltip}
              >
                {info.chain ? (
                  <ChainIcon chain={info.chain} />
                ) : (
                  <ParachainIconDefault className="w-6 h-6" />
                )}
              </Tooltip>
            );

            if (pending) {
              return (
                <div
                  key={`cross-chain-call-pending-${index}`}
                  className="flex flex-wrap items-center gap-2 text14Medium"
                >
                  <div className="flex items-center gap-2">
                    {beforeElement}
                    <span className="text-textTertiary">·</span>
                  </div>
                  <span className="text-textPrimary">{info.label}</span>
                  <span className="text-textTertiary">·</span>
                  <span className="text-textSecondary">Decoding…</span>
                </div>
              );
            }

            if (bytesArr) {
              return (
                <RawCallItem
                  key={`cross-chain-call-raw-${index}`}
                  beforeElement={beforeElement}
                  label={info.label}
                  bytesArr={bytesArr}
                />
              );
            }

            return (
              <DecodeCallItem
                key={`cross-chain-call-decode-${index}`}
                beforeElement={beforeElement}
                decode={decode}
                rawCall={raw}
                method={raw?.method}
                section={raw?.section}
              />
            );
          }}
        />,
      ]}
    />
  );
}

function CrossChainCallWithRelayBlock({ items }) {
  const blockHeight = useReferendumVotingFinishHeight();
  const isVoting = useReferendaIsVoting();
  const finishIndexer = useReferendumVotingFinishIndexer();
  const { relayChainBlockNumber } = useRelayChainBlockNumber(blockHeight);
  // A finished asset hub referendum height has to be mapped back to the relay
  // chain height before the relay / parachain calls can be decoded.
  const needConvertHeight =
    !isVoting && isAssetHubMigrated() && !isBeforeAhm(finishIndexer);

  if (needConvertHeight && !relayChainBlockNumber) {
    return null;
  }

  return (
    <RelayChainBlockApiProvider blockHeightOrHash={relayChainBlockNumber}>
      <CrossChainCallList
        items={items}
        relayChainBlockNumber={relayChainBlockNumber}
      />
    </RelayChainBlockApiProvider>
  );
}

export default function RelayToParaChainCall() {
  const { call, isLoading } = useContext(RawCallContext);
  const items = useMemo(() => collectCrossChainCalls(call), [call]);
  const hasXcm = items.some((item) => item.type === "xcm");

  if (isLoading || !hasXcm) {
    return null;
  }

  return <CrossChainCallWithRelayBlock items={items} />;
}
