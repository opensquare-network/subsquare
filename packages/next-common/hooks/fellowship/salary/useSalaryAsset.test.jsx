// @vitest-environment jsdom
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { useSalaryAsset } from "./useSalaryAsset";
import { getSalaryAsset } from "next-common/utils/consts/getSalaryAsset";
import { differentPaymentAssets } from "next-common/components/fellowship/salary/cycles/paidAssets";

const usdt = { blockHeight: 0, eventIndex: -1, symbol: "USDT", decimals: 6 };
const hollar = {
  blockHeight: 23,
  eventIndex: 4,
  symbol: "HOLLAR",
  decimals: 18,
};
const history = [usdt, hollar];
let section = "fellowship";

vi.mock("next-common/context/chain", () => ({ useChain: () => "collectives" }));
vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ fellowshipSalaryHistory: history }),
}));
vi.mock("next-common/utils/chain", () => ({ isCollectivesChain: () => true }));
vi.mock("next-common/context/collectives/collectives", () => ({
  useCollectivesSection: () => section,
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));

it("uses event order, current config and a safe unknown-unit fallback", () => {
  expect(getSalaryAsset(history, { blockHeight: 23, eventIndex: 3 })).toBe(
    usdt,
  );
  expect(getSalaryAsset(history, { blockHeight: 23, eventIndex: 4 })).toBe(
    hollar,
  );
  expect(getSalaryAsset(history, 22)).toBe(usdt);
  expect(getSalaryAsset(history)).toBe(hollar);
  expect(getSalaryAsset(null)).toEqual({ symbol: "raw", decimals: 0 });
});

it("does not compare payments in different assets with one budget", () => {
  const cycle = {
    salaryConfig: usdt,
    paidByAsset: {
      registeredPaid: { usdt: "1.2", hollar: "0" },
      unRegisteredPaid: { usdt: "0", hollar: "0" },
    },
  };
  expect(differentPaymentAssets(cycle)).toBe(false);
  cycle.paidByAsset.unRegisteredPaid.hollar = "0.000000000000000001";
  expect(differentPaymentAssets(cycle)).toMatchObject({
    usdt: "1.2",
    hollar: "0.000000000000000001",
  });
});

it("shares refreshes across rows, isolates sections and stops on unmount", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  const Row = () => <span>{useSalaryAsset().symbol}</span>;
  const render = () =>
    act(async () =>
      root.render(
        <>
          <Row />
          <Row />
        </>,
      ),
    );

  try {
    backendApi.fetch
      .mockResolvedValueOnce({ result: history })
      .mockResolvedValue({ result: [usdt] });
    await render();
    expect(container.textContent).toBe("HOLLARHOLLAR");
    expect(backendApi.fetch).toHaveBeenCalledExactlyOnceWith(
      "fellowship/salary/config",
    );

    await act(async () => vi.advanceTimersByTimeAsync(60000));
    expect(container.textContent).toBe("USDTUSDT");
    expect(backendApi.fetch).toHaveBeenCalledTimes(2);

    section = "secretary";
    await render();
    expect(backendApi.fetch).toHaveBeenLastCalledWith(
      "secretary/salary/config",
    );
    section = "ambassador";
    await render();
    expect(backendApi.fetch).toHaveBeenCalledTimes(3);
  } finally {
    act(() => root.unmount());
    await vi.advanceTimersByTimeAsync(120000);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    section = "fellowship";
  }
  expect(backendApi.fetch).toHaveBeenCalledTimes(3);
});
