// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import PopupTabs from "next-common/components/bountyDetailPopup/tabsContent";
import CardChildBounties from "./cardChildBounties";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/lib/button/secondary", () => ({ default: "button" }));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("@osn/icons/subsquare", () => ({ SystemMenu: () => null }));
vi.mock("next-common/components/styled/containers/greyPanel", () => ({
  GreyPanel: "span",
}));
vi.mock("next-common/lib/dynamic/popup", () => ({
  default: () =>
    function Popup({ item, total, onClose }) {
      return (
        <section>
          <button onClick={onClose}>Close</button>
          <PopupTabs bountyIndex={item.bountyIndex} total={total} />
        </section>
      );
    },
}));
vi.mock("next-common/components/tabs", () => ({
  default: ({ tabs }) => (
    <>
      {tabs[0].labelExtra}
      {tabs[0].content}
    </>
  ),
}));
vi.mock(
  "next-common/components/bountyDetailPopup/tabsContent/childBountyList",
  () => ({
    default: ({ items, pagination }) => (
      <>
        {items?.[0]?.title}
        {[2, 3].map((page) => (
          <button
            key={page}
            data-page={page}
            onClick={() => pagination.onPageChange(null, page)}
          >
            {page}
          </button>
        ))}
      </>
    ),
  }),
);

let container, root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  backendApi.fetch.mockReset();
});

const card = (count, multiAsset = false) => (
  <CardChildBounties
    item={{ bountyIndex: 0, childBountiesCount: count }}
    multiAsset={multiAsset}
  />
);
const click = (selector) =>
  act(async () => container.querySelector(selector).click());

it.each([false, true])(
  "renders counts on the server and disables zero without fetching (multiAsset=%s)",
  async (multi) => {
    expect(renderToString(card(12, multi))).toContain(">12<");
    await act(async () => root.render(card(0, multi)));
    expect(container.textContent).toContain("0");
    expect(container.querySelector("button").disabled).toBe(true);
    expect(container.querySelector("a")).toBeNull();
    expect(backendApi.fetch).not.toHaveBeenCalled();
  },
);

it("links directly to the filtered multi-asset list without fetching", async () => {
  await act(async () => root.render(card(3, true)));
  expect(container.querySelector("a").getAttribute("href")).toBe(
    "/treasury/multi-asset-child-bounties?parentBountyId=0",
  );
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it.each([
  [false, "bounties/0/child-bounties"],
  [true, "multi-asset-bounties/0/multi-asset-child-bounties"],
])(
  "falls back only for missing counts (multiAsset=%s)",
  async (multi, path) => {
    backendApi.fetch.mockResolvedValue({ result: { total: 14 } });
    await act(async () => root.render(card(undefined, multi)));
    expect(container.textContent).toContain("14");
    expect(backendApi.fetch).toHaveBeenCalledWith(`treasury/${path}`, {
      page: 1,
      pageSize: 1,
    });
    await act(async () => root.render(card(0, multi)));
    expect(container.querySelector("button").disabled).toBe(true);
    expect(backendApi.fetch).toHaveBeenCalledOnce();
  },
);

it("loads only on open, uses the latest total and ignores stale page responses", async () => {
  const path = "treasury/bounties/0/child-bounties";
  const response = (title) => ({ result: { items: [{ title }], total: 62 } });
  let finish;
  backendApi.fetch
    .mockResolvedValueOnce(response("first"))
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValueOnce(response("latest"));
  await act(async () => root.render(card(61)));
  expect(backendApi.fetch).not.toHaveBeenCalled();
  await click("button");
  expect(container.querySelector("section").textContent).toContain("62first");
  await click("[data-page='2']");
  await click("[data-page='3']");
  await act(async () => finish(response("late")));
  expect(container.querySelector("section").textContent).toContain("62latest");
  expect(backendApi.fetch.mock.calls).toEqual(
    [1, 2, 3].map((page) => [path, { page, pageSize: 25 }]),
  );
  await click("section button");
  expect(container.querySelector("section")).toBeNull();
});

it("retries a failed popup request", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ error: { message: "offline" } })
    .mockResolvedValueOnce({
      result: { items: [{ title: "recovered" }], total: 1 },
    });
  await act(async () => root.render(card(1)));
  await click("button");
  expect(container.textContent).toContain("Retry");
  await click("section button:last-child");
  expect(container.textContent).toContain("recovered");
});
