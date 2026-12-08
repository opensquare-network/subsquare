// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import HorizontalTabs from "./horizontalTabs";

vi.mock("next-common/components/tabs/list", () => ({
  default: ({ activeTabValue, onTabClick, tabs }) => (
    <div data-testid="active-tab" data-active-tab={activeTabValue}>
      {tabs.map((tab) => (
        <button key={tab.value} onClick={() => onTabClick(tab)} type="button">
          {typeof tab.label === "function"
            ? tab.label({ active: activeTabValue === tab.value })
            : tab.label}
        </button>
      ))}
    </div>
  ),
}));

vi.mock("next-common/utils", () => ({
  cn: (...classes) => classes.flat().filter(Boolean).join(" "),
}));

vi.mock("./barChart", () => ({ default: () => null }));
vi.mock("../hooks/useChartData", () => ({
  default: () => ({ datasets: [{}] }),
}));
vi.mock("./horizontalSummary", () => ({
  default: ({ projectCount }) => (
    <div data-testid="project-count">{projectCount}</div>
  ),
}));
vi.mock("../hooks/useProjectChartInteraction", () => ({
  default: () => ({
    handleBarClick: vi.fn(),
    ProjectProposalsPopup: null,
  }),
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: ({ children }) => <div>{children}</div>,
}));

let container;
let root;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

const categories = [
  {
    category: "event",
    label: "Events",
    projects: [{ id: 1 }, { id: 2 }],
    totalFiat: 2,
  },
  {
    category: "marketing",
    label: "Marketing",
    projects: [{ id: 3 }],
    totalFiat: 1,
  },
];

describe("HorizontalTabs", () => {
  it("selects the first category when categories arrive after mount", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    await act(() => root.render(<HorizontalTabs categories={[]} />));
    await act(() => root.render(<HorizontalTabs categories={categories} />));

    expect(
      container.querySelector("[data-testid=active-tab]").dataset.activeTab,
    ).toBe("event");
    expect(
      container.querySelectorAll("button")[0].firstChild.className,
    ).toContain("border-theme500");
    expect(
      container.querySelectorAll("button")[1].firstChild.className,
    ).toContain("border-transparent");
    const chartContainer = container.querySelector(".min-w-0");
    expect(chartContainer.style.minHeight).toBe("72px");
    expect(container.querySelector("[data-testid=project-count]").textContent).toBe(
      "2",
    );
  });

  it("updates the active category when a tab is clicked", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    await act(() => root.render(<HorizontalTabs categories={categories} />));
    await act(() => container.querySelectorAll("button")[1].click());

    expect(
      container.querySelector("[data-testid=active-tab]").dataset.activeTab,
    ).toBe("marketing");
    expect(
      container.querySelectorAll("button")[1].firstChild.className,
    ).toContain("border-theme500");
    expect(container.querySelector(".min-w-0").style.minHeight).toBe("72px");
    expect(container.querySelector("[data-testid=project-count]").textContent).toBe(
      "1",
    );
  });
});
