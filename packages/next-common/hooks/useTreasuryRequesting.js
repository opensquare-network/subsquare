import { fetchTreasuryRequesting } from "next-common/services/fetchTreasuryRequesting";
import useAsyncQuery from "./useAsyncQuery";
import { useFiatPriceSnapshot } from "./useFiatPrice";
import getChainSettings from "next-common/utils/consts/settings";
import { getTreasuryValuation } from "next-common/utils/treasury/valuation";
import { CHAIN } from "next-common/utils/constants";
import { useChainSettings } from "next-common/context/chain";

export default function useTreasuryRequesting() {
  const settings = useChainSettings();
  const enabled = !!settings.modules?.referenda?.displayTreasuryRequesting;
  const result = useAsyncQuery(enabled ? fetchTreasuryRequesting : null);
  const { price, loading: priceLoading } = useFiatPriceSnapshot();
  const requesting = result?.value?.requestingSpends;
  const confirming = result?.value?.confirmingSpends;
  const requestingValuation = getTreasuryValuation(requesting, settings, price);
  const confirmingValuation = getTreasuryValuation(confirming, settings, price);

  return {
    loading: enabled && !result,
    failed: !!result?.failed,
    priceLoading,
    price,
    requesting,
    confirming,
    requestingValuation,
    confirmingValuation,
    requestingValue: requestingValuation.total,
    confirmingValue: confirmingValuation.total,
  };
}

export function cumulativeFiatAmount(amounts, price) {
  return getTreasuryValuation(amounts, getChainSettings(CHAIN), price).total;
}
