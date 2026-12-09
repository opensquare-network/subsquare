import Chains from "next-common/utils/consts/chains";

const supportedChains = [Chains.polkadot, Chains.kusama];

export default function isTreasuryStatusSupported(chain) {
  return supportedChains.includes(chain);
}
