import { fetchCoretimeChainHeight } from "next-common/services/fetchScanHeight";
import queryCoretimeConfiguration from "next-common/services/gql/coretime/configuration";
import queryCoretimeStatus from "next-common/services/gql/coretime/status";

export default async function getCoretimeCommonProps({
  allowPartial = false,
} = {}) {
  const requests = [
    fetchCoretimeChainHeight(),
    queryCoretimeConfiguration(),
    queryCoretimeStatus(),
  ];
  const [coretimeScanHeight, configuration, status] = await Promise.all(
    allowPartial
      ? requests.map((request) => request.catch(() => null))
      : requests,
  );

  return {
    props: {
      coretimeScanHeight: coretimeScanHeight ?? null,
      configuration: configuration ?? null,
      status: status ?? null,
    },
  };
}
