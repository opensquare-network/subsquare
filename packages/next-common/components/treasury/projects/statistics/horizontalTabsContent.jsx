import { useMemo } from "react";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import "../../../charts/globalConfig";
import useChartData from "../hooks/useChartData";
import useProjectChartInteraction from "../hooks/useProjectChartInteraction";
import {
  buildHorizontalBarChartData,
  getHorizontalBarChartHeight,
} from "../model/horizontalBarChart";
import { colors } from "../const";
import BarChart from "./barChart";
import ProjectStatisticsSummary from "./summary";

export default function HorizontalTabsContent({
  category,
  reservedChartHeight,
}) {
  const chartData = useChartData(category);
  const { handleBarClick, ProjectProposalsPopup } = useProjectChartInteraction(
    category.projects || [],
  );
  const horizontalBarChartData = useMemo(
    () => buildHorizontalBarChartData(chartData, colors[1]),
    [chartData],
  );

  if (!horizontalBarChartData) {
    return null;
  }

  return (
    <>
      <SecondaryCard className="[&>div:first-child]:mb-4">
        <ProjectStatisticsSummary totalFiat={category.totalFiat} />
        <div className="min-w-0" style={{ minHeight: reservedChartHeight }}>
          <BarChart
            data={horizontalBarChartData}
            height={getHorizontalBarChartHeight(category.projects?.length)}
            onClick={handleBarClick}
          />
        </div>
      </SecondaryCard>
      {ProjectProposalsPopup}
    </>
  );
}
