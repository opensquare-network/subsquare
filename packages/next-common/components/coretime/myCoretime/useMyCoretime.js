import { useMemo } from "react";
import { isNil } from "lodash-es";
import { useCoretimeQuery } from "next-common/hooks/apollo";
import { GET_MY_CORETIME_PAID_CORES } from "next-common/services/gql/coretime/consts";
import { useContextPapiApi } from "next-common/context/papi";
import useCoretimeSale from "next-common/context/coretime/sale/provider";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useRegions from "next-common/components/coretime/regions/useRegions";
import useCoretimeRenewalInfo from "next-common/components/coretime/cores/hooks/useCoretimeRenewalInfo";
import { buildMyCoretimeSummary, collectPaidCores } from "./utils";
import usePoolContributions from "../hooks/usePoolContributions";

// The indexer caps the page size at 100, which is far above the amount of
// purchases (max. ~20) and renewals (max. ~40) of a single sale.
const SALE_CORES_LIMIT = 100;

export default function useMyCoretime() {
  const api = useContextPapiApi();
  const address = useRealAddress();
  const sale = useCoretimeSale();
  const saleId = sale?.id;
  const regionBegin = sale?.info?.regionBegin;
  const regionLength = sale?.configuration?.regionLength;
  const hasPreviousSale = !isNil(saleId) && saleId > 1;

  const { regions, loading: isRegionsLoading } = useRegions();
  const {
    renewalByCore,
    autoRenewByCore,
    failed: renewalsFailed,
    retry: retryRenewals,
    loading: isRenewalInfoLoading,
  } = useCoretimeRenewalInfo();
  const {
    contributions,
    loading: isContributionsLoading,
    failed: contributionsFailed,
    retry: retryContributions,
  } = usePoolContributions(api);

  // Renewed cores leave no region behind, so cores paid for are collected from
  // the sale events of the current and of the previous sale.
  const { data: saleCores, loading: isSaleCoresLoading } = useCoretimeQuery(
    GET_MY_CORETIME_PAID_CORES,
    {
      skip: isNil(saleId),
      variables: {
        saleId: saleId ?? 0,
        prevSaleId: hasPreviousSale ? saleId - 1 : 0,
        hasPrevSale: hasPreviousSale,
        limit: SALE_CORES_LIMIT,
      },
    },
  );

  const paidCores = useMemo(() => {
    if (isNil(regionBegin) || isNil(regionLength)) {
      return [];
    }

    return collectPaidCores({
      renewals: [
        ...(saleCores?.renewals?.items ?? []),
        ...(saleCores?.prevRenewals?.items ?? []),
      ],
      purchases: [
        ...(saleCores?.purchases?.items ?? []),
        ...(saleCores?.prevPurchases?.items ?? []),
      ],
      address,
      begins: [regionBegin, regionBegin - regionLength],
    });
  }, [saleCores, address, regionBegin, regionLength]);

  const summary = useMemo(
    () =>
      buildMyCoretimeSummary({
        regions,
        contributions,
        paidCores,
        renewalsUnavailable: renewalsFailed || isRenewalInfoLoading,
        renewalByCore,
        autoRenewByCore,
        address,
      }),
    [
      regions,
      contributions,
      paidCores,
      renewalsFailed,
      isRenewalInfoLoading,
      renewalByCore,
      autoRenewByCore,
      address,
    ],
  );

  return {
    renewalsFailed,
    retryRenewals,
    summary,
    loading:
      isRegionsLoading ||
      isRenewalInfoLoading ||
      isContributionsLoading ||
      isSaleCoresLoading,
    contributionsFailed,
    retryContributions,
  };
}
