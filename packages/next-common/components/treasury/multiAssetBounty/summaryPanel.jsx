import SummaryItem from "next-common/components/summary/layout/item";
import SummaryLayout from "next-common/components/summary/layout/layout";
import LoadableContent from "next-common/components/common/loadableContent";
import FieldLoading from "next-common/components/icons/fieldLoading";
import { useMultiAssetBountiesSummary } from "next-common/hooks/treasury/multiAssetBounty/useMultiAssetBountiesSummary";
import Tooltip from "next-common/components/tooltip";
import { useContextPapi } from "next-common/context/papi";
import { toPrecision } from "next-common/utils";
import TokenSymbolAsset from "next-common/components/summary/polkadotTreasurySummary/common/tokenSymbolAsset";
import NativeTokenSymbolAsset from "next-common/components/summary/polkadotTreasurySummary/common/nativeTokenSymbolAsset";
import { useChainSettings } from "next-common/context/chain";

const STATUS_TITLES = [
  {
    title: "Approved Bounties",
    key: "approved",
    tooltip: "Bounties approved by governance and awaiting curator acceptance.",
  },
  {
    title: "Active Bounties",
    key: "active",
    tooltip: "Bounties that are currently active and in progress.",
  },
];

function StatusAssets({ assets }) {
  const { symbol: chainSymbol } = useChainSettings();
  if (!assets) return <span>-</span>;
  if (!assets.length) return null;

  return (
    <div className="flex flex-col gap-y-1 !ml-0">
      {assets.map(({ symbol, decimals, total }) =>
        symbol === chainSymbol ? (
          <NativeTokenSymbolAsset key={symbol} free={total.toFixed()} />
        ) : (
          <TokenSymbolAsset
            key={symbol}
            amount={toPrecision(total.toFixed(), decimals)}
            symbol={symbol}
          />
        ),
      )}
    </div>
  );
}

function SummaryItemTitle({ title, tooltip }) {
  return (
    <div className="flex items-center gap-1">
      <span>{title}</span>
      {tooltip && <Tooltip content={tooltip} />}
    </div>
  );
}

export function MultiAssetBountiesSummaryPanelImpl() {
  const { summary, isLoading } = useMultiAssetBountiesSummary();

  return (
    <LoadableContent isLoading={isLoading}>
      <SummaryLayout>
        {STATUS_TITLES.map(({ key, title, tooltip }) => {
          const group = summary?.[key];
          return (
            <SummaryItem
              key={key}
              title={<SummaryItemTitle title={title} tooltip={tooltip} />}
            >
              <div className="flex flex-col gap-y-1">
                <span>{group?.count ?? "-"}</span>
                {group && <StatusAssets assets={group.assets} />}
              </div>
            </SummaryItem>
          );
        })}
      </SummaryLayout>
    </LoadableContent>
  );
}

export default function MultiAssetBountiesSummaryPanel() {
  const { api: papi, checkPallet, connectionError } = useContextPapi();

  if (!papi && !connectionError) {
    return <FieldLoading />;
  }

  if (papi && !checkPallet("MultiAssetBounties", "Bounties")) {
    return null;
  }

  return <MultiAssetBountiesSummaryPanelImpl />;
}
