import Chains from "./chains";

export const ASSET_HUB_OF = {
  [Chains.polkadot]: Chains.polkadotAssetHub,
  [Chains.kusama]: Chains.kusamaAssetHub,
  [Chains.westend]: Chains.westendAssetHub,
  [Chains.paseo]: Chains.paseoAssetHub,
};

// A migrated site keeps its relay name, but NodeSwitch controls Asset Hub.
// System chains can inherit migration settings without changing their identity.
export function getNodeChain(chain, settings) {
  if (settings.assethubMigration && ASSET_HUB_OF[chain]) {
    return ASSET_HUB_OF[chain];
  }
  return chain;
}

// An explicit relay target always means the relay, even on migrated sites.
export function getRpcEndpoints(target, settings) {
  return getNodeChain(target, settings) === target
    ? settings.endpoints
    : settings.relayChainEndpoints;
}
