import CountDown from "next-common/components/summary/countDown";
import { SummaryGreyText } from "next-common/components/summary/styled";
import { useChainSettings } from "next-common/context/chain";
import { useDemocracySummaryData } from "next-common/hooks/useDemoracySummaryData";
import useLaunchPeriod from "next-common/hooks/democracy/useLaunchPeriod";
import { useSelector } from "react-redux";
import { blockTimeSelector } from "next-common/store/reducers/chainSlice";
import { estimateBlocksTime } from "next-common/utils";
import useLaunchProgress from "next-common/hooks/democracy/useLaunchProgress";
import useChainOrScanHeight from "next-common/hooks/height";
import { useContextApi } from "next-common/context/api";
import SummaryLayout from "next-common/components/summary/layout/layout";
import SummaryItem from "next-common/components/summary/layout/item";

export default function DemocracySummary({ summary = {} }) {
  const chainSettings = useChainSettings();
  const {
    modules: { democracy },
  } = chainSettings;
  const summaryData = useDemocracySummaryData(summary);
  const hasDemocracyModule = democracy && !democracy?.archived;

  const progress = useLaunchProgress();
  const api = useContextApi();
  const showLaunchPeriod = hasDemocracyModule && api;

  return (
    <SummaryLayout>
      <SummaryItem title="Referenda">
        <span>
          {summaryData.referenda?.active || 0}
          <SummaryGreyText>{` / ${
            summaryData.referenda?.all || 0
          }`}</SummaryGreyText>
        </span>
      </SummaryItem>
      <SummaryItem title="Proposals">
        <span>
          {summaryData.publicProposals?.active || 0}
          <SummaryGreyText>{` / ${
            summaryData.publicProposals?.all || 0
          }`}</SummaryGreyText>
        </span>
      </SummaryItem>
      {showLaunchPeriod && (
        <SummaryItem
          title="Launch Period"
          suffix={<CountDown percent={progress ?? 0} />}
        >
          <LaunchPeriod />
        </SummaryItem>
      )}
    </SummaryLayout>
  );
}

function LaunchPeriod() {
  const launchPeriod = useLaunchPeriod();
  const blockHeight = useChainOrScanHeight();
  const goneBlocks = blockHeight % launchPeriod;
  const blockTime = useSelector(blockTimeSelector);
  const timeArray = estimateBlocksTime(
    launchPeriod - goneBlocks,
    blockTime,
  ).split(" ");
  const total = estimateBlocksTime(launchPeriod, blockTime).split(" ");

  if (!launchPeriod || !blockHeight) {
    return null;
  }

  return (
    <>
      {(timeArray || []).map((item, index) => (
        <span className={index % 2 === 1 ? "unit" : ""} key={index}>
          {item}
        </span>
      ))}
      <span className="total">/</span>
      {(total || []).map((item, index) => (
        <span className={index % 2 === 1 ? "unit total" : "total"} key={index}>
          {item}
        </span>
      ))}
    </>
  );
}
