import { useState } from "react";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import Tabs from "next-common/components/tabs";
import { RegionTimeProvider } from "next-common/components/coretime/regions/context";
import PoolSummaryItems from "./summaryItems";
import PoolContributions from "./contributions";
import PoolSizeChart from "./poolSizeChart";
import usePoolData from "./usePoolData";
import BrokerReadError from "../brokerReadError";

export default function CoretimePool() {
  const [days, setDays] = useState(7);
  const [activeTab, setActiveTab] = useState("contributions");

  const {
    systemPool,
    privatePool,
    contributions,
    contributionsFailed,
    retryContributions,
    historyDays,
    historyStep,
    loading,
    historyLoading,
  } = usePoolData({ days });

  const tabs = [
    {
      label:
        loading || contributionsFailed
          ? "Contributions"
          : `Contributions (${contributions.length})`,
      value: "contributions",
      content: contributionsFailed ? (
        <BrokerReadError
          subject="pool contributions"
          retry={retryContributions}
        />
      ) : (
        <PoolContributions contributions={contributions} loading={loading} />
      ),
    },
    {
      label: "History",
      value: "history",
      content: (
        <PoolSizeChart
          days={days}
          onDaysChange={setDays}
          historyDays={historyDays}
          step={historyStep}
          loading={historyLoading}
        />
      ),
    },
  ];

  return (
    <RegionTimeProvider>
      <div className="space-y-6">
        <SecondaryCard>
          <h3 className="text16Bold text-textPrimary">Instant pool</h3>
          <div className="text12Medium text-textTertiary">
            Coretime sold on the on-demand market by the system pool and by
            privately contributed regions
          </div>
          <div className="mt-4">
            <PoolSummaryItems
              systemPool={systemPool}
              privatePool={privatePool}
              loading={loading}
            />
          </div>
        </SecondaryCard>

        <SecondaryCard>
          <Tabs
            tabs={tabs}
            activeTabValue={activeTab}
            onTabClick={(tab) => setActiveTab(tab.value)}
            tabsListDivider={false}
          />
        </SecondaryCard>
      </div>
    </RegionTimeProvider>
  );
}
