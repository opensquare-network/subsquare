import treasuryPallets from "../pallets";
import {
  fellowshipTreasurySpendBaseUrl,
  treasurySpendBaseUrl,
} from "next-common/utils/postBaseUrl";

const configs = {
  [treasuryPallets.standard]: {
    apiPath: "treasury/spends",
    listPath: treasurySpendBaseUrl,
    navigation: "governance",
  },
  [treasuryPallets.fellowship]: {
    apiPath: "fellowship/treasury/spends",
    listPath: fellowshipTreasurySpendBaseUrl,
    navigation: "fellowship",
  },
};

export function getTreasurySpendDetailConfig(pallet) {
  if (!Object.hasOwn(configs, pallet)) {
    throw new Error(`Unknown treasury spend pallet: ${pallet}`);
  }
  return configs[pallet];
}
