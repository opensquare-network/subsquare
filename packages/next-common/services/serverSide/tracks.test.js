import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import getChainSettings from "next-common/utils/consts/settings";
import { fetchOpenGovTracksProps } from "./tracks";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/consts/settings", () => ({ default: vi.fn() }));
beforeEach(() => vi.resetAllMocks());

it("starts enabled track requests without waiting for the summary or another track", async () => {
  getChainSettings.mockReturnValue({
    modules: { referenda: true, fellowship: { core: true }, ambassador: true },
  });
  const pending = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ result: [1] })
    .mockResolvedValueOnce({ error: { status: 503 } })
    .mockResolvedValueOnce({ result: [3] });
  const result = fetchOpenGovTracksProps();
  expect(backendApi.fetch.mock.calls.flat()).toEqual([
    "overview/summary",
    "gov2/tracks/summary",
    "fellowship/tracks/summary",
    "ambassador/tracks/summary",
  ]);
  pending.resolve({ result: { count: 5 } });
  expect(await result).toEqual({
    summary: { count: 5 },
    tracks: [1],
    fellowshipTracks: [],
    ambassadorTracks: [3],
  });
});

it("skips disabled modules and keeps missing navigation serializable", async () => {
  getChainSettings.mockReturnValue({
    modules: { fellowship: true, referenda: false },
  });
  backendApi.fetch.mockResolvedValue({ result: null });
  expect(await fetchOpenGovTracksProps()).toEqual({
    summary: {},
    tracks: [],
    fellowshipTracks: [],
    ambassadorTracks: [],
  });
  expect(backendApi.fetch.mock.calls.flat()).toEqual([
    "overview/summary",
    "fellowship/tracks/summary",
  ]);
});
