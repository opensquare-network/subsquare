import querySaleSeries, {
  emptySaleSeries,
} from "next-common/services/gql/coretime/saleSeries";
import getCoretimeCommonProps from "./getCoretimeCommonProps";

async function getSaleData(salePromise, saleId) {
  const sale = await salePromise;
  const id = saleId ?? sale?.id;
  if (!sale || id == null) {
    return { coretimeSale: null, ...emptySaleSeries };
  }

  return { coretimeSale: sale, ...(await querySaleSeries(id, sale)) };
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
