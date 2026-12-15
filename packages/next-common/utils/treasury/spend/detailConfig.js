import { detailPageCategory } from "next-common/utils/consts/business/category";
import treasuryPallets from "../pallets";
import {
  fellowshipTreasurySpendBaseUrl,
  treasurySpendBaseUrl,
} from "next-common/utils/postBaseUrl";

const configs = {
  [treasuryPallets.standard]: {
    detailType: detailPageCategory.TREASURY_SPEND,
    apiPath: "treasury/spends",
    listPath: treasurySpendBaseUrl,
    navigation: "governance",
  },
  [treasuryPallets.fellowship]: {
    detailType: detailPageCategory.FELLOWSHIP_TREASURY_SPEND,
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
