import { MapDataList } from "next-common/components/dataList";
import ProxyLoadError from "next-common/components/data/proxies/proxyLoadError";
import useProxyPage from "next-common/components/data/proxies/hooks/useProxyPage";
import {
  delegatorColumn,
  typeColumn,
  useDelayBlockOrTimeColumn,
} from "./columns";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import HeaderPrompt from "./headerPrompt";

export default function ReceivedProxyList({ data, loading, failed }) {
  const { rows, pager } = useProxyPage(data, loading);
  const delayBlockOrTimeColumn = useDelayBlockOrTimeColumn();
  const columns = [delegatorColumn, typeColumn, delayBlockOrTimeColumn];

  if (failed) return <ProxyLoadError />;

  return (
    <SecondaryCard className="space-y-4">
      <HeaderPrompt
        content={
          "I'm a delegatee and I can submit extrinsics on behalf of others."
        }
      />
      <MapDataList
        loading={loading}
        noDataText="No proxy delegators"
        columnsDef={columns}
        data={rows}
      />
      {pager}
    </SecondaryCard>
  );
}
