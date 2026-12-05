import { startCase } from "lodash-es";

const RELAY_CHAIN_NAMES = {
  polkadot: "Polkadot Relay Chain",
  kusama: "Kusama Relay Chain",
};

const PARACHAIN_NAMES = {
  "asset-hub": "Asset Hub",
  collectives: "Collectives",
  "bridge-hub": "Bridge Hub",
  people: "People",
  coretime: "Coretime",
  bulletin: "Bulletin",
  encointer: "Encointer",
  glutton: "Glutton",
};

// The chain of a comparison is the release asset name, e.g.
// "collectives-polkadot" or "asset-hub-kusama".
export function getRuntimeUpgradeChainName(comparison = {}) {
  const { chain, paraId } = comparison;

  if (!chain) {
    return paraId != null ? `Para ${paraId}` : "Unknown chain";
  }

  if (RELAY_CHAIN_NAMES[chain]) {
    return RELAY_CHAIN_NAMES[chain];
  }

  const baseName = chain.replace(/-(polkadot|kusama)$/, "");
  if (PARACHAIN_NAMES[baseName]) {
    return PARACHAIN_NAMES[baseName];
  }

  return startCase(chain);
}
