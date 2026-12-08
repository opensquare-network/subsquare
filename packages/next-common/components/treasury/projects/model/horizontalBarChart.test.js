import { describe, expect, it } from "vitest";
import {
  buildHorizontalBarChartData,
  getHorizontalBarChartHeight,
  getReservedHorizontalBarChartHeight,
} from "./horizontalBarChart";

describe("horizontal bar chart model", () => {
  it("calculates chart height from the project count", () => {
    expect(getHorizontalBarChartHeight()).toBe(24);
    expect(getHorizontalBarChartHeight(1)).toBe(44);
    expect(getHorizontalBarChartHeight(2)).toBe(72);
  });

  it("reserves enough height for the largest category", () => {
    expect(
      getReservedHorizontalBarChartHeight([
        { projects: [{ id: 1 }] },
        { projects: [{ id: 2 }, { id: 3 }, { id: 4 }] },
        {},
      ]),
    ).toBe(100);
    expect(getReservedHorizontalBarChartHeight()).toBe(24);
  });

  it("adds horizontal bar presentation without mutating chart data", () => {
    const chartData = {
      labels: ["Project"],
      datasets: [{ data: [10], name: ["Project"] }],
    };
    const result = buildHorizontalBarChartData(chartData, "#785DF399");

    expect(result).toEqual({
      labels: ["Project"],
      datasets: [
        {
          data: [10],
          name: ["Project"],
          backgroundColor: "#785DF399",
          borderRadius: 5,
          borderSkipped: false,
          barThickness: 20,
          maxBarThickness: 20,
        },
      ],
    });
    expect(chartData.datasets[0]).toEqual({
      data: [10],
      name: ["Project"],
    });
  });

  it("keeps missing chart data empty", () => {
    expect(buildHorizontalBarChartData(null, "#785DF399")).toBeNull();
  });
});
