import { upperFirst } from "lodash-es";

const treasuryPallets = Object.freeze({
  standard: "treasury",
  community: "communityTreasury",
  fellowship: "fellowshipTreasury",
});

// PAPI and decoded runtime calls use PascalCase pallet names.
export function getTreasuryPapiPallet(pallet) {
  return upperFirst(pallet);
}

export default treasuryPallets;
