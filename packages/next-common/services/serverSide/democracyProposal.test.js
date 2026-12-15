import { beforeEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import {
  publicProposalConfig,
  externalProposalConfig,
} from "next-common/utils/democracy/proposal/detailConfig";
import { fetchOpenGovTracksProps } from "./tracks";
import { getPostDetailServerSideProps } from "./postDetail";
import { getKintsugiProposalServerSideProps as loadKintsugi } from "./democracyProposal";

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

const hash = `0x${"ab".repeat(32)}`;
const objectId = "6abda716122a21953955714f";
beforeEach(() => {
  vi.resetAllMocks();
  fetchOpenGovTracksProps.mockResolvedValue({ tracks: [1] });
});

describe.each([
  [
    "democracy/proposals",
    publicProposalConfig,
    ["0", objectId],
    ["summary", hash, `1_${hash}`],
  ],
  [
    "democracy/externals",
    externalProposalConfig,
    [hash, `0_${hash}`, objectId],
    ["summary", "1", "2_bad"],
  ],
])("%s SSR", (path, config, valid, invalid) => {
  const load = getPostDetailServerSideProps(config);
  it.each(valid)("loads %s with paginated comments by post ID", async (id) => {
    const detail = { _id: objectId };
    const comments = { items: [{ content: "test" }], total: 1 };
    backendApi.fetch
      .mockResolvedValueOnce({ result: detail })
      .mockResolvedValueOnce({ result: comments });
    const { props } = await load({ query: { id, page: "3", page_size: "15" } });
    expect(backendApi.fetch.mock.calls).toEqual([
      [`${path}/${id}`],
      [`${path}/${objectId}/comments`, { page: "3", pageSize: "15" }],
    ]);
    expect(props).toEqual({ detail, comments, tracks: [1] });
  });
  it.each(invalid)("rejects %s before fetching", async (id) => {
    expect(await load({ query: { id } })).toEqual({ notFound: true });
    expect(backendApi.fetch).not.toHaveBeenCalled();
  });
  it("keeps the pending ID and skips unrelated requests", async () => {
    const id = valid[1];
    backendApi.fetch.mockResolvedValue({});
    expect(await load({ query: { id } })).toEqual({
      props: { id, detail: null, comments: EmptyList },
    });
    expect(backendApi.fetch).toHaveBeenCalledOnce();
    expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
  });
});

it("loads Kintsugi referendum zero and summary without OpenGov tracks", async () => {
  const detail = { _id: objectId, referendumIndex: 0 };
  const referendum = { referendumIndex: 0 };
  const data = {
    "democracy/proposals/0": detail,
    "democracy/referendums/0": referendum,
    "overview/summary": { count: 2 },
  };
  backendApi.fetch.mockImplementation(async (path) => ({ result: data[path] }));
  const { props } = await loadKintsugi({ query: { id: "0" } });
  expect(props).toEqual({
    id: "0",
    detail,
    referendum,
    summary: { count: 2 },
    comments: EmptyList,
  });
  expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
});

it("skips the Kintsugi referendum lookup when unlinked", async () => {
  const detail = { _id: objectId };
  backendApi.fetch
    .mockResolvedValueOnce({ result: detail })
    .mockResolvedValue({});
  const { props } = await loadKintsugi({ query: { id: objectId } });
  expect(props).toEqual({
    id: objectId,
    detail,
    referendum: null,
    comments: EmptyList,
    summary: {},
  });
  expect(backendApi.fetch).toHaveBeenCalledTimes(3);
});

it("keeps Kintsugi's pending referendum prop", async () => {
  backendApi.fetch.mockResolvedValue({});
  const { props } = await loadKintsugi({ query: { id: "9" } });
  expect(props).toEqual({
    id: "9",
    detail: null,
    comments: EmptyList,
    referendum: null,
  });
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});
