import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { matchesRouteParams } from "next-common/utils/routeParams";
import { fetchOpenGovTracksProps } from "./tracks";
import { getPolkassemblyServerSideProps } from "./polkassembly";

vi.mock("next-common/lib", () => ({
  withCommonProps:
    (handler, { validateParams }) =>
    (context) =>
      matchesRouteParams(validateParams, context.params, context)
        ? handler(context)
        : { notFound: true },
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("./tracks", () => ({ fetchOpenGovTracksProps: vi.fn() }));

const load = (id) =>
  getPolkassemblyServerSideProps({ params: { id }, query: { id } });
const navigation = { summary: { count: 2 }, tracks: [1] };
beforeEach(() => {
  vi.resetAllMocks();
  fetchOpenGovTracksProps.mockResolvedValue(navigation);
});

it.each(["", "-1", "1_2", "631b005926905684f9e8b850"])(
  "rejects %s before querying the backend",
  async (id) => {
    expect(await load(id)).toEqual({ notFound: true });
    expect(backendApi.fetch).not.toHaveBeenCalled();
    expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
  },
);

it("starts navigation with the post and never requests native comments", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(pending.promise);
  const result = load("0");
  expect(fetchOpenGovTracksProps).toHaveBeenCalledOnce();
  const detail = { _id: "internal", polkassemblyId: 0 };
  pending.resolve({ result: detail });
  expect(await result).toEqual({ props: { detail, ...navigation } });
  expect(backendApi.fetch.mock.calls).toEqual([["polkassembly-discussions/0"]]);
});

it("keeps navigation for a missing post", async () => {
  backendApi.fetch.mockResolvedValue({ error: { status: 404 } });
  expect(await load("15")).toEqual({ props: { detail: null, ...navigation } });
});

it("distinguishes a failed external post from a missing one", async () => {
  backendApi.fetch.mockResolvedValue({
    error: { status: 500, message: "internal detail" },
  });
  expect(await load("15")).toEqual({
    props: { detail: null, detailUnavailable: true, ...navigation },
  });
});
