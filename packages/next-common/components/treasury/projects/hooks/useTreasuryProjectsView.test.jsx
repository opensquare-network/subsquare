// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import useTreasuryProjectsView from "./useTreasuryProjectsView";

vi.mock("next-common/components/listTitleBar", () => ({
  default: ({ title, titleCount, titleExtra }) => (
    <header>
      {title}
      <span data-testid="project-count">{titleCount}</span>
      {titleExtra}
    </header>
  ),
}));

vi.mock("next-common/components/tooltip", () => ({
  default: () => null,
}));

vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ projects: [{ id: 1 }, { id: 2 }] }),
}));

vi.mock("../viewTypeTabs", () => ({
  CATEGORIZED_TAB_ID: "categorized",
  default: ({ selectedTabId, setSelectedTabId }) => (
    <button type="button" onClick={() => setSelectedTabId("table")}>
      {selectedTabId}
    </button>
  ),
}));

let root;
let container;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

function Probe() {
  const { selectedTabId, headerBar } = useTreasuryProjectsView();

  return (
    <>
      <span data-testid="selected-tab">{selectedTabId}</span>
      {headerBar}
    </>
  );
}

describe("useTreasuryProjectsView", () => {
  it("owns the selected view state and its header control", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    await act(() => root.render(<Probe />));

    expect(
      container.querySelector("[data-testid=selected-tab]").textContent,
    ).toBe("categorized");
    expect(
      container.querySelector("[data-testid=project-count]").textContent,
    ).toBe("2");

    await act(() => container.querySelector("button").click());

    expect(
      container.querySelector("[data-testid=selected-tab]").textContent,
    ).toBe("table");
  });
});
