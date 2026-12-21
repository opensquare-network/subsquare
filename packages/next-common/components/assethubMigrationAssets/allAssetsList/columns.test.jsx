import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import PCAssetsList from "./pcAssetList";
import MobileAssetsList from "./mobileAssetsList";

vi.mock("../assetsList", () => ({ colToken: {}, colId: {}, colName: {} }));
vi.mock("next-common/components/styled/containers/scrollerX", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: ({ columnsDef, data }) =>
    columnsDef.filter((col) => col.render).map((col) => col.render(data[0])),
}));
vi.mock("next-common/components/user/addressUser", () => ({
  default: ({ add }) => add ?? "missing address",
}));
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value }) => `supply ${value}`,
}));
vi.mock("next-common/utils", () => ({ toPrecision: String }));
vi.mock("@osn/icons/subsquare", () => ({
  SystemSignalFrozen: () => null,
  SystemSignalDestroying: () => null,
}));
vi.mock("next-common/components/icons/signalIndicator", () => ({
  default: () => "live",
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));

it.each([
  ["desktop", PCAssetsList],
  ["mobile", MobileAssetsList],
])("distinguishes missing details from actual zeroes on %s", (_, Table) => {
  const missing = renderToStaticMarkup(<Table assets={[{ assetId: 7 }]} />);
  expect(missing).not.toContain("missing address");
  expect(missing).not.toContain("supply 0");
  expect(missing.match(/>-<\/span>/g)).toHaveLength(2);
  const zero = renderToStaticMarkup(
    <Table
      assets={[
        { assetId: 7, admin: "admin", accounts: 0, supply: 0, status: "Live" },
      ]}
    />,
  );
  expect(zero).toContain("supply 0");
  expect(zero).toContain(">0<");
  expect(zero).toContain("admin");
});
