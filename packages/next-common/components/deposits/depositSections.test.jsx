// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePathname } from "next/navigation";
import { useChainSettings } from "next-common/context/chain";
import { useProxyDepositsData } from "./sections/proxy";
import MyDeposits from "../myDeposits";
import ProfileDeposits from "../profile/deposits";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));
vi.mock("next-common/context/chain", () => ({ useChainSettings: vi.fn() }));
vi.mock("./sections/proxy", () => ({ useProxyDepositsData: vi.fn() }));
vi.mock("./sections/referenda", () => ({
  default: () => ({ name: "Referenda", activeCount: 0 }),
}));
vi.mock("./sections/fellowship", () => ({
  default: () => ({ name: "Fellowship", activeCount: 1 }),
}));
vi.mock("./sections/democracy", () => ({
  default: () => ({ name: "Democracy", activeCount: 2 }),
}));
vi.mock("./sections/treasury", () => ({
  default: () => ({ name: "Treasury", activeCount: 0 }),
}));
vi.mock("./sections/preimage", () => ({ default: () => ({ total: 12 }) }));
vi.mock("./sections/identity", () => ({
  default: () => ({ depositsCount: 0 }),
}));
vi.mock("../myDeposits/preimages", () => ({
  default: ({ total }) => <span>Preimages {total}</span>,
}));
vi.mock("../myDeposits/identity", () => ({
  default: ({ deposits }) => <span>Identity {deposits.depositsCount}</span>,
}));
vi.mock("../common/withPallet", () => ({
  default: ({ pallet, children }) => pallet === "identity" && children,
}));
vi.mock("../myDeposits/depositTemplate", () => ({
  default: ({ name, activeCount, extra, children }) => (
    <>
      <span>
        {name} {activeCount}
      </span>
      {extra}
      {children}
    </>
  ),
}));
vi.mock("../overview/account/subTabs", () => ({ default: () => <nav /> }));
vi.mock("../popupWithSigner/signerPopupWrapper", () => ({
  default: ({ children }) => <aside>{children}</aside>,
}));
vi.mock("../myProxies/common/columns", () => ({
  delegateeColumn: "delegatee",
  typeColumn: "type",
  useDelayBlockOrTimeColumn: () => "delay",
  removeColumn: "remove",
}));
vi.mock("../profile/proxy/common/columns", () => ({
  delegateeColumn: "delegatee",
  typeColumn: "type",
  useDelayBlockOrTimeColumn: () => "delay",
}));
vi.mock("../dataList", () => ({
  MapDataList: ({ columnsDef, data }) => (
    <output>
      {columnsDef.join(" ")} {data[0]?.delegatee}
    </output>
  ),
}));
vi.mock("@osn/icons/subsquare", () => ({ MenuProxy: () => null }));
vi.mock("../valueDisplay", () => ({
  default: ({ value, symbol }) => (
    <strong>
      {value} {symbol}
    </strong>
  ),
}));
vi.mock("next-common/utils", () => ({ toPrecision: (value) => value }));

const modules = {
  referenda: true,
  fellowship: true,
  democracy: true,
  treasury: { proposals: true },
  proxy: true,
};
let root, container;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  useChainSettings.mockReturnValue({ modules, symbol: "DOT" });
  useProxyDepositsData.mockReturnValue({
    items: [{ delegatee: "Alice" }],
    balance: 42,
    total: 1,
  });
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function render(View, pathname) {
  usePathname.mockReturnValue(pathname);
  act(() => root.render(<View />));
  return Array.from(
    container.querySelectorAll("span"),
    (item) => item.textContent,
  );
}

describe.each([
  ["account", MyDeposits, true],
  ["profile", ProfileDeposits, false],
])("%s deposits", (_, View, editable) => {
  it.each(["/account/deposits", "/user/bob/deposits", null])(
    "preserves proxy permissions and active-first order on %s",
    (path) => {
      expect(render(View, path)).toEqual([
        "Fellowship 1",
        "Democracy 2",
        "Preimages 12",
        "Proxy 1",
        "Referenda 0",
        "Treasury 0",
        "Identity 0",
      ]);
      expect(container.querySelector("output").textContent).toBe(
        editable
          ? "delegatee type delay remove Alice"
          : "delegatee type delay Alice",
      );
      expect(!!container.querySelector("aside")).toBe(editable);
      expect(!!container.querySelector("nav")).toBe(editable);
      expect(container.querySelector("strong").textContent).toBe("42 DOT");
      expect(useProxyDepositsData).toHaveBeenCalledOnce();
      expect(usePathname).not.toHaveBeenCalled();
    },
  );
});

it("puts empty proxies last and respects disabled modules", () => {
  useProxyDepositsData.mockReturnValue({ items: [], total: 0, balance: 0 });
  useChainSettings.mockReturnValue({
    modules: { ...modules, democracy: { archived: true }, treasury: {} },
  });
  expect(render(MyDeposits, "/account/deposits")).toEqual([
    "Fellowship 1",
    "Preimages 12",
    "Referenda 0",
    "Identity 0",
    "Proxy 0",
  ]);
  expect(container.querySelector("strong")).toBeNull();
  useChainSettings.mockReturnValue({ modules: { ...modules, proxy: false } });
  expect(render(ProfileDeposits, "/user/bob/deposits")).not.toContain(
    "Proxy 0",
  );
  expect(container.querySelector("output")).toBeNull();
});
