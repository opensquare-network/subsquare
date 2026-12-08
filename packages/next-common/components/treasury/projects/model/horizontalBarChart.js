const BAR_THICKNESS = 20;
const BAR_GAP = 8;
const CHART_PADDING = 12;

export function getHorizontalBarChartHeight(projectCount = 0) {
  if (projectCount === 0) {
    return CHART_PADDING * 2;
  }

  return (
    CHART_PADDING +
    (BAR_THICKNESS + BAR_GAP) * projectCount -
    BAR_GAP +
    CHART_PADDING
  );
}

export function getReservedHorizontalBarChartHeight(categories = []) {
  return categories.reduce(
    (maxHeight, category) =>
      Math.max(
        maxHeight,
        getHorizontalBarChartHeight(category.projects?.length),
      ),
    getHorizontalBarChartHeight(),
  );
}

export function buildHorizontalBarChartData(chartData, backgroundColor) {
  if (!chartData) {
    return null;
  }

  return {
    ...chartData,
    datasets: [
      {
        ...chartData.datasets[0],
        backgroundColor,
        borderRadius: 5,
        borderSkipped: false,
        barThickness: BAR_THICKNESS,
        maxBarThickness: BAR_THICKNESS,
      },
    ],
  };
}
