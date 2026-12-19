// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import useGov2VoteActions from "next-common/components/pages/components/gov2/sidebar/tally/voteActions/useQueryVoteActions";
import useFellowshipVoteActions from "next-common/components/pages/components/fellowship/referendum/sidebar/tally/voteActions/useQueryVoteActions";

vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));

let container, root, results;

function view(state) {
  if (state.failed) return "failed";
  if (state.loading) return "loading";
  return `ready:${state.voteActions.length}`;
}

function Gov2Probe({ index, id = "gov2" }) {
  const state = useGov2VoteActions(index);
  results[id] = state;
  return <span data-id={id}>{view(state)}</span>;
}

function FellowshipProbe({ index, id = "fellowship" }) {
  const state = useFellowshipVoteActions(index);
  results[id] = state;
  return <span data-id={id}>{view(state)}</span>;
}

async function render(node) {
  await act(async () => {
    root.render(node);
  });
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  results = {};
  backendApi.fetch.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("shares one read across mounted consumers and keeps it when the first unmounts", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValue(pending.promise);

  await render(
    <>
      <Gov2Probe id="a" index={1} />
      <Gov2Probe id="b" index={1} />
    </>,
  );
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  expect(backendApi.fetch).toHaveBeenCalledWith("gov2/referenda/1/actions");
  expect(results).toMatchObject({
    a: { loading: true, failed: false, voteActions: [] },
    b: { loading: true, failed: false, voteActions: [] },
  });

  await render(<Gov2Probe id="b" index={1} />);
  await act(async () => {
    pending.resolve({ result: [{ who: "alice" }] });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(results.b).toMatchObject({
    loading: false,
    failed: false,
    voteActions: [{ who: "alice" }],
  });
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it("distinguishes failure from an empty list and retries for all subscribers", async () => {
  backendApi.fetch.mockResolvedValue({ error: { message: "offline" } });

  await render(
    <>
      <Gov2Probe id="a" index={2} />
      <Gov2Probe id="b" index={2} />
    </>,
  );
  await flush();

  expect(results.a).toMatchObject({
    loading: false,
    failed: true,
    voteActions: [],
  });
  expect(results.b.failed).toBe(true);
  expect(container.textContent).toBe("failedfailed");

  backendApi.fetch.mockResolvedValue({ result: [] });
  await act(async () => {
    await results.a.retry();
  });

  expect(results.a).toMatchObject({
    loading: false,
    failed: false,
    voteActions: [],
  });
  expect(results.b).toMatchObject({
    loading: false,
    failed: false,
    voteActions: [],
  });
  expect(container.textContent).toBe("ready:0ready:0");
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
});

it.each([undefined, null, {}, "bad"])(
  "treats malformed result %j as a failure",
  async (result) => {
    backendApi.fetch.mockResolvedValue({ result });
    await render(<Gov2Probe index={3} />);
    await flush();
    expect(results.gov2).toMatchObject({
      loading: false,
      failed: true,
      voteActions: [],
    });
  },
);

it("ignores late results for a previous referendum or an earlier visit", async () => {
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  const third = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise)
    .mockReturnValueOnce(third.promise);

  await render(<Gov2Probe id="g" index={10} />);
  await render(<Gov2Probe id="g" index={11} />);
  await render(<Gov2Probe id="g" index={10} />);

  expect(backendApi.fetch).toHaveBeenCalledTimes(3);
  expect(results.g).toMatchObject({
    loading: true,
    failed: false,
    voteActions: [],
  });

  await act(async () => {
    first.resolve({ result: [{ who: "old" }] });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(results.g).toMatchObject({
    loading: true,
    failed: false,
    voteActions: [],
  });

  await act(async () => {
    second.resolve({ result: [{ who: "other" }] });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(results.g).toMatchObject({
    loading: true,
    failed: false,
    voteActions: [],
  });

  await act(async () => {
    third.resolve({ result: [{ who: "new" }] });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(results.g).toMatchObject({
    loading: false,
    failed: false,
    voteActions: [{ who: "new" }],
  });
});

it("ignores a response after all subscribers unmount", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValue(pending.promise);

  await render(<Gov2Probe index={4} />);
  await act(async () => {
    root.render(null);
  });
  await act(async () => {
    pending.resolve({ result: [{ who: "late" }] });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  expect(backendApi.fetch).toHaveBeenCalledOnce();
  expect(container.textContent).toBe("");
});

it("keeps gov2 and fellowship requests separate", async () => {
  const gov2 = Promise.withResolvers();
  const fellowship = Promise.withResolvers();
  backendApi.fetch.mockImplementation((url) =>
    url.startsWith("gov2/") ? gov2.promise : fellowship.promise,
  );

  await render(
    <>
      <Gov2Probe id="g" index={7} />
      <FellowshipProbe id="f" index={7} />
    </>,
  );

  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  expect(backendApi.fetch).toHaveBeenCalledWith("gov2/referenda/7/actions");
  expect(backendApi.fetch).toHaveBeenCalledWith(
    "fellowship/referenda/7/actions",
  );

  await act(async () => {
    gov2.resolve({ result: [{ who: "g" }] });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(results.g).toMatchObject({
    loading: false,
    failed: false,
    voteActions: [{ who: "g" }],
  });
  expect(results.f).toMatchObject({ loading: true, voteActions: [] });

  await act(async () => {
    fellowship.resolve({ result: [{ who: "f" }, { who: "f2" }] });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(results.f).toMatchObject({
    loading: false,
    failed: false,
    voteActions: [{ who: "f" }, { who: "f2" }],
  });
});

it("does not request actions without a referendum index", async () => {
  await render(<Gov2Probe index={undefined} />);

  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(results.gov2).toMatchObject({
    loading: false,
    failed: false,
    voteActions: [],
  });
});
