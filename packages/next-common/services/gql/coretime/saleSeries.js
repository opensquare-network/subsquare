import {
  queryCoretimeSalePurchasesChart,
  queryCoretimeSaleRenewalsChart,
} from "./chart";
import queryCoretimeSaleTimeline from "./timeline";

export const emptySaleSeries = {
  coretimeSaleRenewalsChart: null,
  coretimeSalePurchasesChart: null,
  coretimeSaleTimeline: [],
};

export default async function querySaleSeries(
  id,
  { renewalCount, purchaseCount },
) {
  const [renewals, purchases, timeline] = await Promise.allSettled([
    queryCoretimeSaleRenewalsChart(id, { limit: renewalCount }),
    queryCoretimeSalePurchasesChart(id, { limit: purchaseCount }),
    queryCoretimeSaleTimeline(id),
  ]);

  return {
    coretimeSaleRenewalsChart: renewals.value ?? null,
    coretimeSalePurchasesChart: purchases.value ?? null,
    coretimeSaleTimeline: Array.isArray(timeline.value)
      ? timeline.value.filter(Boolean)
      : [],
  };
}
