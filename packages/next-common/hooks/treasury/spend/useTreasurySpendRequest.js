import { useChain, useChainSettings } from "next-common/context/chain";
import { SYMBOL_DECIMALS } from "next-common/utils/consts/asset";
import Chains from "next-common/utils/consts/chains";

const collectivesAssetHubs = {
  [Chains.collectives]: "assethub-polkadot",
  [Chains.westendCollectives]: "assethub-westend",
};

export default function useTreasurySpendRequest(extractedTreasuryInfo) {
  const chain = useChain();
  const { decimals, assethubMigration } = useChainSettings();
  const { amount, assetKind, beneficiary, beneficiaryLocation } =
    extractedTreasuryInfo ?? {};
  const { type, symbol } = assetKind ?? {};
  const address = beneficiary?.address;
  const domain =
    assethubMigration?.statescanAssethubDomain ?? collectivesAssetHubs[chain];
  const isAssetHub = (beneficiary?.chain ?? assetKind?.chain) === "assethub";

  return {
    amount,
    symbol,
    decimals: type === "native" ? decimals : SYMBOL_DECIMALS[symbol],
    beneficiary: address,
    beneficiaryLocation,
    beneficiaryLink:
      address && isAssetHub && domain
        ? `https://${domain}.statescan.io/#/accounts/${address}`
        : null,
  };
}
