import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { fetchMenuActiveCountsProps } from "./menuActiveCounts";
import { fetchOverviewSummaryProps } from "./overviewSummary";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
beforeEach(() => vi.resetAllMocks());

it("fetches menu active counts without full summary or tracks", async () => {
  const result = { gov2Referenda: { active: 6 } };
  backendApi.fetch.mockResolvedValue({ result });

  await expect(fetchMenuActiveCountsProps()).resolves.toEqual({
    summary: result,
  });
  expect(backendApi.fetch).toHaveBeenCalledWith("overview/active-counts");
});

it("falls back to an empty summary when active counts are unavailable", async () => {
  backendApi.fetch.mockResolvedValue({ error: { status: 503 } });

  await expect(fetchMenuActiveCountsProps()).resolves.toEqual({
    summary: {},
  });
});

it("fetches the full overview summary when explicitly requested", async () => {
  const result = { referenda: { active: 1, all: 2 } };
  backendApi.fetch.mockResolvedValue({ result });

  await expect(fetchOverviewSummaryProps()).resolves.toEqual({
    summary: result,
  });
  expect(backendApi.fetch).toHaveBeenCalledWith("overview/summary");
});
