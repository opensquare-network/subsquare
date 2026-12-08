import dynamic from "next/dynamic";
import { usePageProps } from "next-common/context/page";
import { useMemo } from "react";
import { GRID_LABELS, HORIZONTAL_LABELS } from "./const";
import buildCategoryStatistics from "./model/buildCategoryStatistics";

const HorizontalTabs = dynamic(() => import("./statistics/horizontalTabs"), {
  ssr: false,
});
const Statistics = dynamic(() => import("./statistics"), {
  ssr: false,
});

export default function StatisticsView() {
  const { projects = [] } = usePageProps();

  return (
    <>
      <GridChart projects={projects} />
      <HorizontalChart projects={projects} />
    </>
  );
}

function GridChart({ projects }) {
  const categories = useMemo(
    () => buildCategoryStatistics(projects, GRID_LABELS),
    [projects],
  );

  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-4 max-sm:grid-cols-1">
      {categories.map((data) => (
        <Statistics key={data.category} data={data} />
      ))}
    </div>
  );
}

function HorizontalChart({ projects }) {
  const categories = useMemo(
    () => buildCategoryStatistics(projects, HORIZONTAL_LABELS),
    [projects],
  );

  return <HorizontalTabs categories={categories} />;
}
