import { useChain, useChainSettings } from "next-common/context/chain";
import { useUser } from "next-common/context/user";
import useProfileAddress from "next-common/components/profile/useProfileAddress";
import { useEffect, useState } from "react";
import TransferList from "./list";
import Pagination from "next-common/components/pagination";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import { getStatescanApiDomain } from "next-common/utils/statescan";
import Tabs from "next-common/components/tabs";
import Loading from "next-common/components/loading";
import AssetsTransfersHistory from "next-common/components/assethubMigrationAssets/transferHistory/index";
import ForeignAssetsTransfersTable from "next-common/components/assethubMigrationAssets/foreignAssets/transfers";
import {
  AssetHubTabsProvider,
  useTransferCount,
} from "next-common/components/assethubMigrationAssets/context/assetHubTabsProvider";
import Tooltip from "next-common/components/tooltip";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import useAccountTransfers from "./useAccountTransfers";

function TabLabel({ active, children, count, tooltip }) {
  return (
    <span
      className={`cursor-pointer font-bold text-[16px] leading-6 ${
        active ? "text-textPrimary" : "text-textTertiary"
      }`}
    >
      <Tooltip content={tooltip}>{children}</Tooltip>
      <span className="ml-1 font-medium text-[16px] leading-6 text-textTertiary">
        {count == null ? <Loading size={16} /> : count}
      </span>
    </span>
  );
}

function TransferError({ retry }) {
  return (
    <span role="alert">
      Failed to load transfers{" "}
      <button type="button" className="text-theme500 underline" onClick={retry}>
        Retry
      </button>
    </span>
  );
}

function useNativeTransferTab({
  value,
  title,
  tooltip,
  address,
  apiDomain,
  statescanDomain,
}) {
  const [pagination, setPagination] = useState({ apiDomain, page: 1 });
  const page = pagination.apiDomain === apiDomain ? pagination.page : 1;
  const { transfers, loading, error, total, pageSize, retry } =
    useAccountTransfers({ apiDomain, address, page });

  return {
    value,
    label({ active }) {
      return (
        <TabLabel
          active={active}
          count={total === null ? "-" : total}
          tooltip={tooltip}
        >
          {title}
        </TabLabel>
      );
    },
    content: (
      <SecondaryCard>
        <TransferList
          isLoading={loading}
          items={transfers?.items}
          statescanDomain={statescanDomain}
          noDataText={error ? <TransferError retry={retry} /> : undefined}
        />
        <Pagination
          page={page}
          pageSize={pageSize}
          onPageChange={(e, page) => {
            e.stopPropagation();
            e.preventDefault();
            setPagination({ apiDomain, page });
          }}
          total={total}
        />
      </SecondaryCard>
    ),
  };
}

function ReportTransferTotal({ address, onTotalChange }) {
  const [total] = useTransferCount(address);

  useEffect(() => {
    onTotalChange(total === null ? "-" : total);
  }, [total, onTotalChange]);

  return null;
}

function AssetHistory({ onTotalChange, address, children }) {
  return (
    <AssetHubTabsProvider>
      <ReportTransferTotal address={address} onTotalChange={onTotalChange} />
      {children}
    </AssetHubTabsProvider>
  );
}

export default function ProfileTransfers() {
  const address = useProfileAddress();
  const { assethubMigration } = useChainSettings();
  const [activeTab, setActiveTab] = useState(
    assethubMigration?.statescanAssethubApiDomain ? "assethub" : "relay",
  );
  return (
    <TransferTabs
      key={address}
      address={address}
      activeTab={activeTab}
      setActiveTab={setActiveTab}
    />
  );
}

function TransferTabs({ address, activeTab, setActiveTab }) {
  const user = useUser();
  const foreignAddress = address || user?.address;
  const { assethubMigration, supportForeignAssets, symbol } =
    useChainSettings();
  const hasAssetHub = isAssetHubMigrated();
  const chain = useChain();
  const assethubApiDomain = assethubMigration?.statescanAssethubApiDomain;
  const [assetsTotal, setAssetsTotal] = useState(null);
  const [foreignAssetsTotal, setForeignAssetsTotal] = useState(null);

  const nativeTransfersOnRelayTabDef = useNativeTransferTab({
    value: "relay",
    title: assethubApiDomain ? `${symbol} on Relay` : symbol,
    tooltip: `${symbol} transfers on Relay chain`,
    address,
    apiDomain: getStatescanApiDomain(chain),
  });

  const nativeTransfersOnAssethubTabDef = useNativeTransferTab({
    value: "assethub",
    title: symbol,
    tooltip: `${symbol} transfers on AssetHub`,
    address,
    apiDomain: assethubApiDomain,
    statescanDomain: assethubMigration?.statescanAssethubDomain,
  });

  const assetTransfersTabDef = {
    value: "assets",
    label({ active }) {
      return (
        <TabLabel
          active={active}
          count={assetsTotal}
          tooltip={"Assets transfers on AssetHub"}
        >
          Assets
        </TabLabel>
      );
    },
    content: (
      <AssetHistory address={address} onTotalChange={setAssetsTotal}>
        <SecondaryCard>
          <AssetsTransfersHistory address={address} />
        </SecondaryCard>
      </AssetHistory>
    ),
  };

  const foreignAssetsTransfersTabDef = {
    value: "foreignAssets",
    label({ active }) {
      return (
        <TabLabel
          active={active}
          count={foreignAssetsTotal}
          tooltip={"Foreign assets transfers on AssetHub"}
        >
          Foreign Assets
        </TabLabel>
      );
    },
    content: (
      <AssetHistory
        address={foreignAddress}
        onTotalChange={setForeignAssetsTotal}
      >
        <ForeignAssetsTransfersTable address={foreignAddress} />
      </AssetHistory>
    ),
  };

  const tabs = [
    assethubApiDomain && nativeTransfersOnAssethubTabDef,
    nativeTransfersOnRelayTabDef,
    hasAssetHub && assetTransfersTabDef,
    hasAssetHub && supportForeignAssets && foreignAssetsTransfersTabDef,
  ].filter(Boolean);

  if (tabs.length === 1) {
    return tabs[0].content;
  }

  return (
    <Tabs
      activeTabValue={activeTab}
      onTabClick={(tab) => setActiveTab(tab.value)}
      tabs={tabs}
      tabsListDivider={false}
      tabsListClassName="ml-6 mb-4"
    />
  );
}
