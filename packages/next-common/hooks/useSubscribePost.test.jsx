// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import useSubscribePost from "./useSubscribePost";

const dispatch = vi.fn();
vi.mock("next-common/context/post", () => ({
  POST_UPDATE_ACTION: "UPDATE",
  usePostDispatch: () => dispatch,
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/viewfuncs", () => ({ toApiType: vi.fn() }));
vi.mock("react-redux", () => ({ useSelector: () => 6000 }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));

function Poll({ url, finished }) {
  useSubscribePost(url, finished);
  return null;
}

let root;
function render(url, finished = false) {
  act(() => root.render(<Poll url={url} finished={finished} />));
}

function startSlowPoll() {
  // Simulate a response that can still resolve after the request is aborted.
  let resolve;
  backendApi.fetch.mockReturnValueOnce(new Promise((done) => (resolve = done)));
  vi.advanceTimersByTime(6000);
  return resolve;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  backendApi.fetch.mockResolvedValue({});
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("useSubscribePost", () => {
  it("ignores the previous post's response after navigation", async () => {
    render("gov2/referendums/2");
    const resolveOld = startSlowPoll();
    render("gov2/referendums/3");
    const current = { referendumIndex: 3 };
    backendApi.fetch.mockResolvedValue({ result: current });
    await vi.advanceTimersByTimeAsync(6000);
    resolveOld({ result: { referendumIndex: 2 } });
    await vi.advanceTimersByTimeAsync(0);

    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith({ type: "UPDATE", post: current });
    expect(backendApi.fetch.mock.calls[0][2].signal.aborted).toBe(true);
    expect(backendApi.fetch.mock.calls[1][0]).toBe("gov2/referendums/3");
  });

  it("skips overlapping polls and resumes after an API error", async () => {
    render("motions/100_0xabc");
    const resolve = startSlowPoll();
    vi.advanceTimersByTime(12000);
    expect(backendApi.fetch).toHaveBeenCalledTimes(1);

    resolve({ error: { status: 500 } });
    backendApi.fetch.mockResolvedValue({ result: { motionIndex: 1 } });
    await vi.advanceTimersByTimeAsync(6000);
    expect(backendApi.fetch).toHaveBeenCalledTimes(2);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("discards pending updates and stops polling when voting ends", async () => {
    render("gov2/referendums/0");
    const resolve = startSlowPoll();
    render("gov2/referendums/0", true);
    resolve({ result: { referendumIndex: 0 } });
    await vi.advanceTimersByTimeAsync(12000);
    expect(dispatch).not.toHaveBeenCalled();
    expect(backendApi.fetch).toHaveBeenCalledTimes(1);
  });
});
