import { beforeEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { fetchOpenGovTracksProps } from "next-common/services/serverSide/tracks";
import { defaultPageSize, EmptyList } from "next-common/utils/constants";
import { fetchList, fetchListWithTracks } from "./fetchList";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/constants", () => ({
  defaultPageSize: 20,
  EmptyList: { items: [], total: 0, page: 1, pageSize: 20 },
}));
vi.mock("next-common/services/serverSide/tracks", () => ({
  fetchOpenGovTracksProps: vi.fn(),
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

describe("fetchListWithTracks", () => {
  it("starts the list and tracks requests together", async () => {
    const listPending = Promise.withResolvers();
    const tracksPending = Promise.withResolvers();
    backendApi.fetch.mockReturnValue(listPending.promise);
    fetchOpenGovTracksProps.mockReturnValue(tracksPending.promise);

    const promise = fetchListWithTracks("motions", {
      query: { page: "2", page_size: "10" },
    });
    expect(backendApi.fetch).toHaveBeenCalledWith("motions", {
      page: "2",
      pageSize: "10",
      simple: true,
    });
    expect(fetchOpenGovTracksProps).toHaveBeenCalledTimes(1);

    const tracksProps = {
      summary: {},
      tracks: [],
      fellowshipTracks: [],
      ambassadorTracks: [],
    };
    const list = { items: [{ id: 1 }] };
    tracksPending.resolve(tracksProps);
    listPending.resolve({ result: list });

    await expect(promise).resolves.toEqual({ list, tracksProps });
  });

  it("falls back to EmptyList when the list request fails", async () => {
    backendApi.fetch.mockResolvedValue({ error: { status: 503 } });
    fetchOpenGovTracksProps.mockResolvedValue({ summary: {} });

    await expect(fetchListWithTracks("posts", { query: {} })).resolves.toEqual({
      list: EmptyList,
      tracksProps: { summary: {} },
    });
  });
});
