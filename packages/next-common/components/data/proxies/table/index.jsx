import TreeMapDataList from "next-common/components/dataList/treeList";
import { desktopColumns, mobileColumns } from "./columns";
import { useAllProxiesContext } from "next-common/components/data/context/allProxies";
import useProxyPage from "../hooks/useProxyPage";
import { useNavCollapsed } from "next-common/context/nav";
import { cn } from "next-common/utils";
import useFilterAllProxies from "next-common/components/data/proxies/hooks/useFilterAllProxies";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import TableHeader from "next-common/components/data/common/tableHeader";
import ProxyLoadError from "../proxyLoadError";

export default function ProxyExplorerTable() {
  const { data, loading, failed } = useAllProxiesContext();
  if (failed) return <ProxyLoadError />;

  return <ProxyList data={data} loading={loading} />;
}

function ProxyList({ data, loading }) {
  const [navCollapsed] = useNavCollapsed();
  const { filteredProxies, total, isLoading, filterKey } = useFilterAllProxies(
    data,
    loading,
  );
  const { rows, pager } = useProxyPage(filteredProxies, isLoading, filterKey);

  return (
    <div className="flex flex-col gap-y-4">
      <TableHeader total={total} loading={isLoading} />
      <SecondaryCard className="space-y-2">
        <TreeMapDataList
          className={cn(navCollapsed ? "max-sm:hidden" : "max-md:hidden")}
          columnsDef={desktopColumns}
          data={rows}
          loading={isLoading}
          treeKey="items"
        />

        <TreeMapDataList
          className={cn(
            "hidden",
            navCollapsed ? "max-sm:block" : "max-md:block",
          )}
          columnsDef={mobileColumns}
          data={rows}
          loading={isLoading}
          treeKey="items"
        />
        {pager}
      </SecondaryCard>
    </div>
  );
}
