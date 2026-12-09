// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import BeneficiariesFilters from "./filters";

vi.mock("next-common/components/select", () => ({
  default: () => <div data-testid="tag-filter" />,
}));

vi.mock("next-common/components/searchBox", () => ({
  default: ({ placeholder }) => (
    <div data-testid="identity-filter">{placeholder}</div>
  ),
}));

let container;
let root;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

async function renderFilters(showTagFilter) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  await act(() =>
    root.render(
      <BeneficiariesFilters
        showTagFilter={showTagFilter}
        tag=""
        tagOptions={[]}
        onTagChange={vi.fn()}
        search=""
        onSearchChange={vi.fn()}
      />,
    ),
  );
}

describe("BeneficiariesFilters", () => {
  it("shows tag and identity filters for Polkadot", async () => {
    await renderFilters(true);

    expect(container.querySelector("[data-testid=tag-filter]")).not.toBeNull();
    expect(container.querySelector("[data-testid=identity-filter]")).not.toBeNull();
  });

  it("only shows identity filter for Kusama", async () => {
    await renderFilters(false);

    expect(container.querySelector("[data-testid=tag-filter]")).toBeNull();
    expect(container.querySelector("[data-testid=identity-filter]")).not.toBeNull();
  });
});
