import { afterEach, describe, expect, it, vi } from "vitest";

function drawCurve(Chart) {
  const canvas = { width: 200, height: 80, getContext: () => context };
  const context = {
    canvas,
    measureText: () => ({ width: 6 }),
    setTransform() {},
    resetTransform() {},
    clearRect() {},
    save() {},
    restore() {},
    beginPath() {},
    rect() {},
    clip() {},
    setLineDash() {},
    moveTo() {},
    bezierCurveTo: vi.fn(),
    stroke: vi.fn(),
  };
  try {
    new Chart(canvas, {
      type: "line",
      data: {
        labels: [0, 1, 2],
        datasets: [{ data: [90, 60, 50], tension: 0.1, pointRadius: 0 }],
      },
      options: {
        animation: false,
        plugins: false,
        scales: { x: { display: false }, y: { display: false } },
      },
    });
    return context;
  } finally {
    Chart.getChart(canvas)?.destroy();
  }
}

async function loadChart(Path) {
  // Chart.js checks for Path2D once, when the module loads.
  vi.stubGlobal("Path2D", Path);
  vi.resetModules();
  await import("./globalConfig");
  const { default: Chart } = await import("chart.js/auto");
  return Chart;
}

describe("Chart.js line rendering", () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
    const { default: Chart } = await import("chart.js/auto");
    delete Chart.defaults.datasets.line.segment;
  });

  it("draws curves on the canvas when Path2D lacks bezierCurveTo", async () => {
    class PartialPath {
      moveTo() {}
    }
    Object.freeze(PartialPath.prototype);
    const Chart = await loadChart(PartialPath);

    const context = drawCurve(Chart);
    expect(context.bezierCurveTo).toHaveBeenCalledTimes(2);
    expect(context.stroke).toHaveBeenCalledWith();
  });

  it("keeps the cached path when Path2D supports curves", async () => {
    class CurvePath {
      moveTo() {}
      bezierCurveTo() {}
    }
    const Chart = await loadChart(CurvePath);

    const context = drawCurve(Chart);
    expect(context.stroke).toHaveBeenCalledWith(expect.any(CurvePath));
    expect(context.bezierCurveTo).not.toHaveBeenCalled();
  });
});
