import useApprovedList from "./useApprovedList";
import { useMemo } from "react";
import BigNumber from "bignumber.js";
import { useFiatPriceSnapshot } from "next-common/hooks/useFiatPrice";
import { toPrecision } from "next-common/utils";
import { useChainSettings } from "next-common/context/chain";

export default function useApprovedProposal() {
  return useApprovedList("treasury/proposals/dotreasury-list", "proposalIndex");
}

export function useApprovedProposalStatistics() {
  const { decimals } = useChainSettings();
  const {
    result,
    loading: loadingProposal,
    failed,
    retry,
  } = useApprovedProposal();
  const { price: fiatPrice, loading: fiatPriceLoading } =
    useFiatPriceSnapshot();

  return useMemo(() => {
    return {
      totalAmount: result?.items?.reduce((acc, item) => {
        const value = toPrecision(item?.onchainData?.value, decimals);
        const amountInFiat = BigNumber(value).multipliedBy(fiatPrice ?? 0);
        return acc.plus(amountInFiat ?? 0);
      }, BigNumber(0)),
      total: result?.total,
      failed,
      retry,
      loading: loadingProposal || fiatPriceLoading,
    };
  }, [
    result,
    loadingProposal,
    decimals,
    fiatPrice,
    fiatPriceLoading,
    failed,
    retry,
  ]);
}
