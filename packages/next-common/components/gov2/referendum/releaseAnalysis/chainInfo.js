import Chains from "next-common/utils/consts/chains";
import { getChainSettingsPolyfill } from "next-common/utils/consts/settingsPolyfill";
import { getParachain } from "next-common/utils/gov2/relayToParachainDecodeSupport";
import { AssetHubParaId } from "next-common/components/paraChainTeleportPopup/teleportFromRelayChainToParaChain";
import { getRuntimeUpgradeChainName } from "./chainName";

// Resolve the icon chain and the tooltip of a runtime upgrade comparison.
// Mirrors how the cross-chain call list displays its destination chain.
export function getComparisonChainInfo(
  comparison = {},
  { relayChain, localChain } = {},
) {
  const { kind, paraId } = comparison;
  const name = getRuntimeUpgradeChainName(comparison);

  if (kind === "relay") {
    const settings = getChainSettingsPolyfill(relayChain);
    return {
      chain: relayChain,
      tooltip: `Chain Name: ${settings?.name || name}\nRelay chain`,
    };
  }

  if (kind === "local") {
    const settings = getChainSettingsPolyfill(localChain);
    const isAssetHub =
      localChain === Chains.polkadotAssetHub ||
      localChain === Chains.kusamaAssetHub;
    return {
      chain: localChain,
      tooltip: [
        `Chain Name: ${settings?.name || name}`,
        ...(isAssetHub ? [`Chain ID: ${AssetHubParaId}`] : []),
        "Local chain",
      ].join("\n"),
    };
  }

  if (kind === "parachain" && paraId != null) {
    const chain = getParachain(paraId);
    if (chain) {
      const settings = getChainSettingsPolyfill(chain);
      return {
        chain,
        tooltip: `Chain Name: ${settings?.name || name}\nChain ID: ${paraId}`,
      };
    }
    return { chain: null, tooltip: `Chain ID: ${paraId}` };
  }

  if (paraId != null) {
    return { chain: null, tooltip: `Chain ID: ${paraId}` };
  }

  return {
    chain: null,
    tooltip: "The destination chain could not be identified from the call",
  };
}
