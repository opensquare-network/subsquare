import useRealAddress from "next-common/utils/hooks/useRealAddress";
import ForeignAssetsTable from "./table";
import ForeignAssetsTransfers from "./transfers";
import AssetHubTabs from "next-common/components/assethubMigrationAssets/tabs";
import { AssetHubTabsProvider } from "next-common/components/assethubMigrationAssets/context/assetHubTabsProvider";
import { TABS } from "next-common/components/assethubMigrationAssets/context/assetHubTabsProvider";
import { useChainSettings } from "next-common/context/chain";
import { useUser } from "next-common/context/user";
import { TitleContainer } from "next-common/components/styled/containers/titleContainer";
import { useAssetCount } from "next-common/components/assethubMigrationAssets/context/assetHubTabsProvider";
import { ForeignAssetMetadataProvider } from "next-common/components/assethubMigrationAssets/context/foreignAssetMetadata";

function ForeignAssetsWithTransfers() {
  const user = useUser();
  const address = useRealAddress();
  return (
    <AssetHubTabsProvider>
      <ForeignAssetMetadataProvider>
        <AssetHubTabs
          assetKind="foreignAssets"
          assetAddress={address}
          address={user?.address}
          customLabels={{ [TABS.assets]: "Foreign Assets" }}
        >
          <ForeignAssetsTable />
          <ForeignAssetsTransfers />
        </AssetHubTabs>
      </ForeignAssetMetadataProvider>
    </AssetHubTabsProvider>
  );
}

function ForeignAssetsHeader() {
  const address = useRealAddress();
  const [count] = useAssetCount(address, "foreignAssets");

  return (
    <TitleContainer className="justify-start gap-x-1">
      Foreign Asset
      <span className="text16Medium text-textTertiary">{count ?? "-"}</span>
    </TitleContainer>
  );
}

function ForeignAssetsWithoutTransfers() {
  return (
    <AssetHubTabsProvider>
      <ForeignAssetMetadataProvider>
        <ForeignAssetsHeader />
        <ForeignAssetsTable />
      </ForeignAssetMetadataProvider>
    </AssetHubTabsProvider>
  );
}

export default function ForeignAssets() {
  const { supportForeignAssets } = useChainSettings();

  if (!supportForeignAssets) {
    return <ForeignAssetsWithoutTransfers />;
  }

  return <ForeignAssetsWithTransfers />;
}
