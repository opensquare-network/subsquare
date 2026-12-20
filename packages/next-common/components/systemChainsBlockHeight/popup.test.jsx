import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Popup from "./popup";
import useChainApi from "next-common/hooks/chain/useChainApi";

vi.mock("next-common/lib/dynamic/popup", () => ({
  default:
    () =>
    ({ children }) =>
      children,
}));
vi.mock("next-common/hooks/chain/useChainApi", () => ({
  default: vi.fn(() => "people"),
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => ({ modules: { coretime: true } }),
}));
vi.mock("next-common/hooks/relayScanHeight", () => ({
  useRelayChainLatestHeight: () => 1,
}));
vi.mock("next-common/hooks/height", () => ({ default: () => 2 }));
vi.mock("next-common/hooks/chain/useBestHeight", () => ({
  default: (api) => (api === "people" ? 3 : null),
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ blockTime: 12000 }),
}));
const subscribe = vi.fn();
vi.mock("next-common/hooks/scanHeight/useSubScanHeightStream", () => ({
  useSubScanHeightStream: (options) => subscribe(options),
}));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: ({ data }) =>
    data.map(({ network, height }) => `${network} ${height}`).join(", "),
}));
vi.mock("next-common/components/icons/fieldLoading", () => ({}));
vi.mock("next-common/components/header/chainIcon", () => ({}));

it("keeps all four rows with a People subscription and a Coretime scan stream", () => {
  vi.stubGlobal("React", React);
  try {
    subscribe.mockImplementationOnce(({ callback }) => callback(4));
    expect(renderToStaticMarkup(<Popup />)).toContain(
      "Relay Chain 1, Asset Hub 2, People 3, Coretime 4",
    );
    expect(useChainApi).toHaveBeenCalledExactlyOnceWith("polkadot-people");
    expect(subscribe).toHaveBeenCalledWith(
      expect.objectContaining({
        enabled: true,
        url: "stream/coretime-chain-height?interval=12000",
      }),
    );
  } finally {
    vi.unstubAllGlobals();
  }
});
