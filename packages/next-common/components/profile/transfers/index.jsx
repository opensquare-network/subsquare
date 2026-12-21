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
import useAccountTransfers, {
  DEFAULT_TRANSFERS_PAGE_SIZE,
} from "./useAccountTransfers";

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

function RelayTransferContent({ onTotalChange }) {
  const chain = useChain();
  const address = useProfileAddress();
  const [page, setPage] = useState(1);
  const domain = getStatescanApiDomain(chain);
  const { transfers, loading, error, total, pageSize } = useAccountTransfers({
    apiDomain: domain,
    address,
    page,
    pageSize: DEFAULT_TRANSFERS_PAGE_SIZE,
  });

  useEffect(() => {
    if (loading) {
      return;
    }
    onTotalChange?.(error ? 0 : total);
  }, [loading, error, total, onTotalChange]);

  return (
    <>
      <TransferList
        isLoading={loading}
        items={transfers?.items}
        noDataText={error ? "Failed to load transfers" : undefined}
      />
      <Pagination
        page={page}
        pageSize={pageSize}
        onPageChange={(e, page) => {
          e.stopPropagation();
          e.preventDefault();
          setPage(page);
        }}
        total={total}
      />
    </>
  );
}

function AssetHubTransferContent({ assethubMigration, onTotalChange }) {
  const address = useProfileAddress();
  const [page, setPage] = useState(1);
  const apiDomain = assethubMigration?.statescanAssethubApiDomain;
  const { transfers, loading, error, total, pageSize } = useAccountTransfers({
    apiDomain,
    address,
    page,
    pageSize: DEFAULT_TRANSFERS_PAGE_SIZE,
  });

  useEffect(() => {
    if (loading) {
      return;
    }
    onTotalChange?.(error ? 0 : total);
  }, [loading, error, total, onTotalChange]);

  return (
    <>
      <TransferList
        isLoading={loading}
        items={transfers?.items}
        statescanDomain={assethubMigration?.statescanAssethubDomain}
        noDataText={error ? "Failed to load transfers" : undefined}
      />
      <Pagination
        page={page}
        pageSize={pageSize}
        onPageChange={(e, page) => {
          e.stopPropagation();
          e.preventDefault();
          setPage(page);
        }}
        total={total}
      />
    </>
  );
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
  const hasStatescanAssethubApiDomain =
    !!assethubMigration?.statescanAssethubApiDomain;
  const [relayTotal, setRelayTotal] = useState(null);
  const [assethubTotal, setAssethubTotal] = useState(null);
  const [assetsTotal, setAssetsTotal] = useState(null);
  const [foreignAssetsTotal, setForeignAssetsTotal] = useState(null);

  let labelNativeTransfersOnRelay = symbol;
  let labelNativeTransfersOnAssetHub = symbol;
  if (hasStatescanAssethubApiDomain) {
    labelNativeTransfersOnRelay = `${symbol} on Relay`;
  }

  const nativeTransfersOnRelayTabDef = {
    value: "relay",
    label({ active }) {
      return (
        <TabLabel
          active={active}
          count={relayTotal}
          tooltip={`${symbol} transfers on Relay chain`}
        >
          {labelNativeTransfersOnRelay}
        </TabLabel>
      );
    },
    content: (
      <SecondaryCard>
        <RelayTransferContent key={address} onTotalChange={setRelayTotal} />
      </SecondaryCard>
    ),
  };

  const nativeTransfersOnAssethubTabDef = {
    value: "assethub",
    label({ active }) {
      return (
        <TabLabel
          active={active}
          count={assethubTotal}
          tooltip={`${symbol} transfers on AssetHub`}
        >
          {labelNativeTransfersOnAssetHub}
        </TabLabel>
      );
    },
    content: (
      <SecondaryCard>
        <AssetHubTransferContent
          key={address}
          assethubMigration={assethubMigration}
          onTotalChange={setAssethubTotal}
        />
      </SecondaryCard>
    ),
  };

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
    hasStatescanAssethubApiDomain && nativeTransfersOnAssethubTabDef,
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
