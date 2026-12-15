import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import { fetchOpenGovTracksProps } from "./tracks";
import {
  getDemocracyReferendumServerSideProps as load,
  getKintsugiReferendumServerSideProps as loadKintsugi,
} from "./democracyReferendum";

vi.mock("next-common/lib", () => ({
  withCommonProps:
    (handler, { validateParams }) =>
    (context) =>
      validateParams.id(context.query.id)
        ? handler(context)
        : { notFound: true },
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/constants", () => ({
  EmptyList: { items: [], total: 0 },
}));
vi.mock("./tracks", () => ({ fetchOpenGovTracksProps: vi.fn() }));
const objectId = "631b005926905684f9e8b850";
beforeEach(() => vi.resetAllMocks());

it("loads referendum zero, paginated comments by post ID and track data", async () => {
  const detail = { _id: objectId, referendumIndex: 0 };
  const comments = { items: [{ content: "test" }], total: 1 };
  backendApi.fetch
    .mockResolvedValueOnce({ result: detail })
    .mockResolvedValueOnce({ result: comments });
  fetchOpenGovTracksProps.mockResolvedValue({ tracks: [1] });
  const { props } = await load({
    query: { id: "0", page: "3", page_size: "15" },
  });
  expect(backendApi.fetch.mock.calls).toEqual([
    ["democracy/referendums/0"],
    [
      `democracy/referendums/${objectId}/comments`,
      { page: "3", pageSize: "15" },
    ],
  ]);
  expect(props).toEqual({ detail, comments, tracks: [1] });
});

it.each(["summary", objectId, "1_2"])(
  "rejects nonnumeric main app ID %s",
  async (id) => {
    expect(await load({ query: { id } })).toEqual({ notFound: true });
    expect(backendApi.fetch).not.toHaveBeenCalled();
  },
);

it.each(["0", objectId])(
  "loads Kintsugi %s and public proposal zero with its summary",
  async (id) => {
    const detail = {
      _id: objectId,
      referendumIndex: 2,
      onchainData: { publicProposalIndex: 0 },
    };
    const publicProposal = { proposalIndex: 0 };
    const summary = { count: 2 };
    const records = {
      [`democracy/referendums/${id}`]: detail,
      "democracy/proposals/0": publicProposal,
      "overview/summary": summary,
    };
    backendApi.fetch.mockImplementation(async (url) => ({
      result: records[url],
    }));
    const { props } = await loadKintsugi({ query: { id } });
    expect(props).toEqual({
      id,
      detail,
      publicProposal,
      summary,
      comments: EmptyList,
    });
    expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
  },
);

it("skips the Kintsugi proposal request for an unlinked referendum", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ result: { _id: objectId } })
    .mockResolvedValue({});
  const { props } = await loadKintsugi({ query: { id: "1" } });
  expect(props.publicProposal).toBeNull();
  expect(props.summary).toEqual({});
  expect(backendApi.fetch).toHaveBeenCalledTimes(3);
});

it.each([false, true])(
  "keeps pending props without extra requests (Kintsugi %s)",
  async (kintsugi) => {
    backendApi.fetch.mockResolvedValue({});
    const { props } = await (kintsugi ? loadKintsugi : load)({
      query: { id: "42" },
    });
    expect(props).toEqual({
      id: "42",
      detail: null,
      comments: EmptyList,
      ...(kintsugi && { publicProposal: null }),
    });
    expect(backendApi.fetch).toHaveBeenCalledOnce();
    expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
  },
);
