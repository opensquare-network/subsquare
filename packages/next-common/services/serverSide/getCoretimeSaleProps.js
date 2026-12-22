import {
  queryCoretimeSalePurchasesChart,
  queryCoretimeSaleRenewalsChart,
} from "next-common/services/gql/coretime/chart";
import queryCoretimeSaleTimeline from "next-common/services/gql/coretime/timeline";
import getCoretimeCommonProps from "./getCoretimeCommonProps";

async function getSaleData(salePromise, saleId) {
  const sale = await salePromise;
  const id = saleId ?? sale?.id;
  if (!sale || id == null) {
    return {
      coretimeSale: null,
      coretimeSaleRenewalsChart: null,
      coretimeSalePurchasesChart: null,
      coretimeSaleTimeline: [],
    };
  }

  // Only the sale is required. Keep each successful series independently.
  const [renewals, purchases, timeline] = await Promise.allSettled([
    queryCoretimeSaleRenewalsChart(id, { limit: sale.renewalCount }),
    queryCoretimeSalePurchasesChart(id, { limit: sale.purchaseCount }),
    queryCoretimeSaleTimeline(id),
  ]);

  return {
    coretimeSale: sale,
    coretimeSaleRenewalsChart: renewals.value ?? null,
    coretimeSalePurchasesChart: purchases.value ?? null,
    coretimeSaleTimeline: Array.isArray(timeline.value)
      ? timeline.value.filter(Boolean)
      : [],
  };
}

export default async function getCoretimeSaleProps(salePromise, saleId) {
  const [common, saleData] = await Promise.all([
    getCoretimeCommonProps({ allowPartial: true }),
    getSaleData(salePromise, saleId),
  ]);

  return {
    ...common,
    props: { ...common?.props, ...saleData },
  };
}
