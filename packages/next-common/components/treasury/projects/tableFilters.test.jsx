// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import TreasuryProjectsTableFilters from "./tableFilters";

const selectProps = vi.hoisted(() => ({ current: null }));
const searchProps = vi.hoisted(() => ({ current: null }));

vi.mock("next-common/components/select", () => ({
  default: (props) => {
    selectProps.current = props;
    return <div data-testid="category-select" />;
  },
}));

vi.mock("next-common/components/searchBox", () => ({
  default: (props) => {
    searchProps.current = props;
    return <div data-testid="name-search" />;
  },
}));

let container;
let root;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

describe("TreasuryProjectsTableFilters", () => {
  it("builds category options from projects and debounces name search", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    await act(() =>
      root.render(
        <TreasuryProjectsTableFilters
          projects={[
            { category: "marketing" },
            { category: "event" },
            { category: "marketing" },
          ]}
          category=""
          onCategoryChange={vi.fn()}
          name=""
          onNameChange={vi.fn()}
        />,
      ),
    );

    expect(selectProps.current.options).toEqual([
      { value: "", label: "All Categories" },
      { value: "event", label: "Events" },
      { value: "marketing", label: "Marketing" },
    ]);
    expect(searchProps.current).toMatchObject({
      isDebounce: true,
      debounceDelay: 500,
      placeholder: "Search project name",
    });
  });
});
