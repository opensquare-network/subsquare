import treasuryPallets from "next-common/utils/treasury/pallets";

const balanceSections = new Set([
  "auctions",
  "balances",
  "bounties",
  "childBounties",
  "convictionVoting",
  "crowdloan",
  "democracy",
  "slots",
  "staking",
  treasuryPallets.standard,
]);

export default function shouldShowBalance(section) {
  return balanceSections.has(section);
}
