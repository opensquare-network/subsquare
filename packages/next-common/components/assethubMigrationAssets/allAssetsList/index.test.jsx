// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AssetMetadataProvider } from "../context/assetMetadata";
import {
  AssetHubMetadataProvider,
  useAssetHubMetadata,
} from "next-common/components/overview/accountInfo/context/assetHubMetadataContext";
import AllAssetsList from "./index";

let pageApi, hubApi, root, container, rows, overview;
const known = [{ assetId: 8 }, { assetId: 4 }];
vi.mock("next-common/context/api", () => ({ useContextApi: () => pageApi }));
vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubApi: () => hubApi,
}));
vi.mock("../known", () => ({ useKnownAssetHubAssets: () => known }));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: ({ children }) => children,
}));
vi.mock("next-common/components/pagination/usePaginationComponent", () => ({
  default: () => ({ page: 1, setPage: () => {} }),
}));
vi.mock("./useSearchAllAssets", () => ({
  default: (assets) => assets,
  SearchInput: () => null,
}));
vi.mock("./assetsList", () => ({
  default: ({ assets }) => {
    rows.push(assets);
    return assets
      ? assets.map((a) => a.symbol).join(",") || "empty"
      : "loading";
  },
}));

const key = (id) => ({ args: [{ toNumber: () => id }] });
const field = (value) => ({ toJSON: () => value });
function metadata(id, symbol) {
  return [
    key(id),
    {
      symbol: { toUtf8: () => symbol },
      name: {
        toUtf8: () => {
          throw new Error("invalid UTF-8");
        },
        toHuman: () => "fallback",
      },
      decimals: { toNumber: () => 12 },
      isFrozen: field(false),
    },
  ];
}
function detail(id) {
  return [
    key(id),
    {
      isSome: true,
      unwrap: () => ({
        owner: field("owner"),
        issuer: field("issuer"),
        admin: field("admin"),
        freezer: field("freezer"),
        supply: field("12345678901234567890"),
        accounts: { toNumber: () => 42 },
        status: field("Live"),
      }),
    },
  ];
}
function api(tokens = [], details = []) {
  return {
    query: {
      assets: {
        metadata: { entries: vi.fn(async () => tokens) },
        asset: { entries: vi.fn(async () => details) },
      },
    },
  };
}

function Overview() {
  overview.push(useAssetHubMetadata().data);
  return null;
}
async function show(page, hub) {
  pageApi = page;
  hubApi = hub;
  rows = [];
  overview = [];
  await act(async () =>
    root.render(
      <>
        <AssetMetadataProvider>
          <AllAssetsList />
        </AssetMetadataProvider>
        <AssetHubMetadataProvider>
          <Overview />
        </AssetHubMetadataProvider>
      </>,
    ),
  );
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("keeps API selection, numeric asset IDs, UTF-8 fallback and large supply values", async () => {
  const page = api([metadata(0, "PAGE")], [detail(0)]);
  const hub = api([metadata(1, "HUB")]);
  await show(page, hub);
  await show(page, hub);
  expect(rows.at(-1)).toEqual([
    {
      assetId: 0,
      symbol: "PAGE",
      name: "fallback",
      decimals: 12,
      isFrozen: false,
      owner: "owner",
      issuer: "issuer",
      admin: "admin",
      freezer: "freezer",
      supply: "12345678901234567890",
      accounts: 42,
      status: "Live",
    },
  ]);
  expect(overview.at(-1)).toMatchObject([{ assetId: 1, symbol: "HUB" }]);
  expect(page.query.assets.metadata.entries).toHaveBeenCalledOnce();
  expect(page.query.assets.asset.entries).toHaveBeenCalledOnce();
  expect(hub.query.assets.metadata.entries).toHaveBeenCalledOnce();
  expect(hub.query.assets.asset.entries).not.toHaveBeenCalled();
});

it("keeps metadata-only assets, known order then numeric ID, and excludes detail-only rows", async () => {
  await show(
    api(
      [10, 4, 2, 8].map((id) => metadata(id, String(id))),
      [detail(8), detail(100)],
    ),
  );
  expect(rows.at(-1).map((asset) => asset.assetId)).toEqual([8, 4, 2, 10]);
  expect(rows.at(-1)[1].accounts).toBeUndefined();
});

it("hides old data immediately and never pairs new metadata with old details", async () => {
  const details = Promise.withResolvers();
  const hub = Promise.withResolvers();
  await show(api([metadata(1, "OLD")], [detail(1)]), api([metadata(2, "OLD")]));
  await show(api([metadata(1, "NEW")], details.promise), api(hub.promise));
  expect(rows.every((value) => value === undefined)).toBe(true);
  expect(overview[0]).toBeUndefined();
  await act(async () => details.resolve([]));
  expect(rows.at(-1)[0].symbol).toBe("NEW");
  expect(rows.at(-1)[0].accounts).toBeUndefined();
  await act(async () => hub.resolve([metadata(3, "HUB")]));
  expect(overview.at(-1)[0].symbol).toBe("HUB");
  await show(null, null);
  expect(rows[0]).toBeUndefined();
  expect(overview[0]).toBeUndefined();
});

it("ignores late responses including failures when returning to the first API", async () => {
  const a = api([metadata(1, "A")], [detail(1)]);
  const oldMetadata = Promise.withResolvers();
  const oldDetails = Promise.withResolvers();
  await show(a);
  await show(api(oldMetadata.promise, oldDetails.promise));
  await show(a);
  expect(rows[0]).toBeUndefined();
  expect(a.query.assets.metadata.entries).toHaveBeenCalledTimes(2);
  await act(async () => {
    oldMetadata.resolve([metadata(1, "B")]);
    oldDetails.reject(new Error("old node"));
  });
  expect(rows.at(-1)[0].symbol).toBe("A");
  expect(container.querySelector("[role=alert]")).toBeNull();
});

it.each(["asset", "metadata"])(
  "reports a failed %s read and recovers to a valid empty list",
  async (storage) => {
    const node = api();
    node.query.assets[storage].entries.mockRejectedValueOnce(
      new Error("offline"),
    );
    await show(node);
    expect(container.querySelector("[role=alert]")?.textContent).toBe(
      "Failed to load assets.",
    );
    await show(api());
    expect(container.textContent).toContain("empty");
    expect(container.querySelector("[role=alert]")).toBeNull();
  },
);

it("handles decoding errors and keeps an unavailable overview silent", async () => {
  const broken = metadata(1, "bad");
  broken[1].name.toHuman = () => {
    throw new Error("cannot decode");
  };
  await show(api([broken]), api([broken]));
  expect(container.querySelector("[role=alert]")?.textContent).toBe(
    "Failed to load assets.",
  );
  expect(overview.at(-1)).toBeUndefined();
});

it("does not decode late values after unmount", async () => {
  const pending = Promise.withResolvers();
  await show(api(pending.promise));
  act(() => root.render(null));
  const row = metadata(1, "OLD");
  const decode = vi.spyOn(row[1].symbol, "toUtf8");
  await act(async () => pending.resolve([row]));
  expect(decode).not.toHaveBeenCalled();
});

it("keeps metadata when the asset storage option is empty", async () => {
  const unwrap = vi.fn(() => {
    throw new Error("None");
  });
  await show(
    api(
      [metadata(1, "ONE"), metadata(2, "TWO")],
      [[key(1), { isSome: false, isNone: true, unwrap }], detail(2)],
    ),
  );
  expect(unwrap).not.toHaveBeenCalled();
  expect(rows.at(-1)).toMatchObject([
    { symbol: "ONE" },
    { symbol: "TWO", accounts: 42 },
  ]);
});
