import AssetHubTabs from "next-common/components/assethubMigrationAssets/tabs/index";
import { AssetHubTabsProvider } from "next-common/components/assethubMigrationAssets/context/assetHubTabsProvider";
import { TABS } from "next-common/components/assethubMigrationAssets/context/assetHubTabsProvider";
import { TitleContainer } from "next-common/components/styled/containers/titleContainer";
import { useChainSettings } from "next-common/context/chain";
import { usePageProps } from "next-common/context/page";
import { useUser } from "next-common/context/user";
import ProfileForeignAssetsTransfers from "./transfers";
import ProfileForeignAssetsTable from "./foreignAssetsList";
import { useAssetCount } from "next-common/components/assethubMigrationAssets/context/assetHubTabsProvider";
import { ForeignAssetMetadataProvider } from "next-common/components/assethubMigrationAssets/context/foreignAssetMetadata";

function ForeignAssetsWithTransfers() {
  const { id } = usePageProps();
  const user = useUser();
  return (
    <AssetHubTabs
      assetKind="foreignAssets"
      assetAddress={id}
      address={id || user?.address}
      customLabels={{ [TABS.assets]: "Foreign Assets" }}
    >
      <ProfileForeignAssetsTable />
      <ProfileForeignAssetsTransfers />
    </AssetHubTabs>
  );
}

function ForeignAssetsHeader() {
  const address = usePageProps().id;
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
    <>
      <ForeignAssetsHeader />
      <ProfileForeignAssetsTable />
    </>
  );
}

export default function ProfileForeignAssets() {
  const { supportForeignAssets } = useChainSettings();

  return (
    <AssetHubTabsProvider>
      <ForeignAssetMetadataProvider>
        {supportForeignAssets ? (
          <ForeignAssetsWithTransfers />
        ) : (
          <ForeignAssetsWithoutTransfers />
        )}
      </ForeignAssetMetadataProvider>
    </AssetHubTabsProvider>
  );
}
