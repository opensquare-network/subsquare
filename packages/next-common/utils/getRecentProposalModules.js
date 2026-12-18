import Chains from "./consts/chains";

export default function getRecentProposalModules(chain, modules) {
  if (chain !== Chains.polkadot) {
    return modules;
  }

  // Polkadot keeps both archives accessible outside Recent Proposals.
  return { ...modules, council: false, technicalCommittee: false };
}
