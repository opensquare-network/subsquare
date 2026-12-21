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
  overview.push(useAssetHubMetadata());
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
