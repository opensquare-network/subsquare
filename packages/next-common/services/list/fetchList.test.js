import { beforeEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { fetchMenuActiveCountsProps } from "next-common/services/serverSide/menuActiveCounts";
import { fetchOverviewSummaryProps } from "next-common/services/serverSide/overviewSummary";
import { defaultPageSize, EmptyList } from "next-common/utils/constants";
import {
  fetchList,
  fetchListWithMenuActiveCounts,
  fetchListWithOverviewSummary,
} from "./fetchList";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/constants", () => ({
  defaultPageSize: 20,
  EmptyList: { items: [], total: 0, page: 1, pageSize: 20 },
}));
vi.mock("next-common/services/serverSide/menuActiveCounts", () => ({
  fetchMenuActiveCountsProps: vi.fn(),
}));
vi.mock("next-common/services/serverSide/overviewSummary", () => ({
  fetchOverviewSummaryProps: vi.fn(),
}));

beforeEach(() => vi.resetAllMocks());

describe("fetchList", () => {
  it("uses default pagination and EmptyList fallback", async () => {
    backendApi.fetch.mockResolvedValue({ error: { message: "unavailable" } });

    await expect(fetchList("posts", { query: {} })).resolves.toBe(EmptyList);
    expect(backendApi.fetch).toHaveBeenCalledWith("posts", {
      page: 1,
      pageSize: defaultPageSize,
      simple: true,
    });
  });

  it("uses query pagination and custom params", async () => {
    const result = { items: [{ id: 1 }] };
    backendApi.fetch.mockResolvedValue({ result });

    await expect(
      fetchList(
        "posts",
        { query: { page: "2", page_size: "5" } },
        { label: "discussions" },
      ),
    ).resolves.toEqual(result);
    expect(backendApi.fetch).toHaveBeenCalledWith("posts", {
      label: "discussions",
      page: "2",
      pageSize: "5",
      simple: true,
    });
  });
});

describe("fetchListWithMenuActiveCounts", () => {
  it("starts the list and menu active count requests together", async () => {
    const listPending = Promise.withResolvers();
    const summaryPending = Promise.withResolvers();
    backendApi.fetch.mockReturnValue(listPending.promise);
    fetchMenuActiveCountsProps.mockReturnValue(summaryPending.promise);

    const promise = fetchListWithMenuActiveCounts("motions", {
      query: { page: "2", page_size: "10" },
    });
    expect(backendApi.fetch).toHaveBeenCalledWith("motions", {
      page: "2",
      pageSize: "10",
      simple: true,
    });
    expect(fetchMenuActiveCountsProps).toHaveBeenCalledTimes(1);

    const summaryProps = { summary: { gov2Referenda: { active: 1 } } };
    const list = { items: [{ id: 1 }] };
    summaryPending.resolve(summaryProps);
    listPending.resolve({ result: list });

    await expect(promise).resolves.toEqual({ list, summaryProps });
  });

  it("falls back to EmptyList when the list request fails", async () => {
    backendApi.fetch.mockResolvedValue({ error: { status: 503 } });
    fetchMenuActiveCountsProps.mockResolvedValue({ summary: {} });

    await expect(
      fetchListWithMenuActiveCounts("posts", { query: {} }),
    ).resolves.toEqual({
      list: EmptyList,
      summaryProps: { summary: {} },
    });
  });
});

describe("fetchListWithOverviewSummary", () => {
  it("uses the full overview summary when active and all counts are needed", async () => {
    const list = { items: [{ id: 1 }] };
    backendApi.fetch.mockResolvedValue({ result: list });
    fetchOverviewSummaryProps.mockResolvedValue({
      summary: { referenda: { active: 1, all: 2 } },
    });

    await expect(
      fetchListWithOverviewSummary("democracy/referendums", { query: {} }),
    ).resolves.toEqual({
      list,
      summaryProps: { summary: { referenda: { active: 1, all: 2 } } },
    });
    expect(fetchOverviewSummaryProps).toHaveBeenCalledTimes(1);
    expect(fetchMenuActiveCountsProps).not.toHaveBeenCalled();
  });
});
