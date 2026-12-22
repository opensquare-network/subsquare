import { fetchTreasuryRequesting } from "next-common/services/fetchTreasuryRequesting";
import { useEffect, useMemo, useState } from "react";
import { useFiatPriceSnapshot } from "./useFiatPrice";
import getChainSettings from "next-common/utils/consts/settings";
import { getTreasuryValuation } from "next-common/utils/treasury/valuation";
import { CHAIN } from "next-common/utils/constants";
import { useChainSettings } from "next-common/context/chain";

export default function useTreasuryRequesting() {
  const { price, loading: priceLoading } = useFiatPriceSnapshot();
  const [requesting, setRequesting] = useState([]);
  const [confirming, setConfirming] = useState([]);
  const [loading, setLoading] = useState(false);
  const { modules } = useChainSettings();

  const isSupported = useMemo(() => {
    return modules?.referenda?.displayTreasuryRequesting;
  }, [modules]);

  useEffect(() => {
    if (!isSupported) {
      return;
    }

    setLoading(true);
    fetchTreasuryRequesting()
      .then((data) => {
        setConfirming(data?.confirmingSpends || []);
        setRequesting(data?.requestingSpends || []);
      })
      .catch((err) => {
        console.error("fetchTreasuryRequesting", err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [isSupported]);

  return {
    loading: loading || priceLoading,
    price,
    requesting,
    confirming,
    requestingValue: cumulativeFiatAmount(requesting, price),
    confirmingValue: cumulativeFiatAmount(confirming, price),
  };
}

export function cumulativeFiatAmount(amounts, price) {
  return getTreasuryValuation(amounts, getChainSettings(CHAIN), price).total;
}
