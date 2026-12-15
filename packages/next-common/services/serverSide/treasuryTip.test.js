import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import { fetchOpenGovTracksProps } from "./tracks";
import { getTreasuryTipServerSideProps as load } from "./treasuryTip";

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
const author = "5C62Ck4UrFPiBtoCmeSrgF7x9yv9mn38446dhCpsi2mLHiFT";

beforeEach(() => {
  vi.resetAllMocks();
  fetchOpenGovTracksProps.mockResolvedValue({ tracks: [1] });
});

it.each([hash, `0_${hash}`, objectId])(
  "loads tip %s and comments by post ID without mutating historic author data",
  async (id) => {
    const detail = Object.freeze({
      _id: objectId,
      hash,
      height: 0,
      authors: [null, "invalid", author, [author]],
    });
    const comments = { items: [{ content: "test" }], total: 1 };
    backendApi.fetch
      .mockResolvedValueOnce({ result: detail })
      .mockResolvedValueOnce({ result: comments });
    const { props } = await load({ query: { id, page: "3", page_size: "15" } });
    expect(backendApi.fetch.mock.calls).toEqual([
      [`treasury/tips/${id}`],
      [`treasury/tips/${objectId}/comments`, { page: "3", pageSize: "15" }],
    ]);
    expect(props).toEqual({
      detail: { ...detail, authors: [author] },
      comments,
      tracks: [1],
    });
    expect(detail.authors).toHaveLength(4);
  },
);

it("tolerates a malformed authors field and missing comments", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ result: { _id: objectId, authors: "invalid" } })
    .mockResolvedValueOnce({});
  const { props } = await load({ query: { id: hash } });
  expect(props.detail.authors).toEqual([]);
  expect(props.comments).toBe(EmptyList);
});

it("retains the full pending tip ID without fetching comments or tracks", async () => {
  const id = `123_${hash}`;
  backendApi.fetch.mockResolvedValue({});
  expect(await load({ query: { id } })).toEqual({
    props: { id, detail: null, comments: EmptyList },
  });
  expect(backendApi.fetch).toHaveBeenCalledTimes(1);
  expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
});

it.each(["summary", "123", "12_", `abc_${hash}`, `1_2_${hash}`])(
  "rejects invalid tip route %s before querying the backend",
  async (id) => {
    expect(await load({ query: { id } })).toEqual({ notFound: true });
    expect(backendApi.fetch).not.toHaveBeenCalled();
  },
);
