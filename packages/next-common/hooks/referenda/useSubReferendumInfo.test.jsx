// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useContextApi } from "next-common/context/api";
import { useOnchainData } from "next-common/context/post";
import { useReferendaPallet } from "next-common/context/referenda/pallet";
import useFinishHeight from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import { setReferendaReferendumInfo } from "next-common/store/reducers/referenda/info";
import useSubReferendumInfo from "./useSubReferendumInfo";

const dispatch = vi.fn();
vi.mock("react-redux", () => ({ useDispatch: () => dispatch }));
vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));
vi.mock("next-common/context/post", () => ({ useOnchainData: vi.fn() }));
vi.mock("next-common/context/referenda/pallet", () => ({
  useReferendaPallet: vi.fn(),
}));
vi.mock(
  "next-common/context/post/referenda/useReferendumVotingFinishHeight",
  () => ({ default: vi.fn() }),
);
vi.mock("next-common/store/reducers/referenda/votes", () => ({
  triggerFetchVotes: () => ({ type: "votes" }),
}));

let root, subscribe;
function Probe() {
  useSubReferendumInfo();
  return null;
}
async function render(referendumIndex) {
  useOnchainData.mockReturnValue({ referendumIndex, info: { indexed: true } });
  await act(async () => root.render(<Probe />));
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  subscribe = vi.fn();
  useReferendaPallet.mockReturnValue("referenda");
  useContextApi.mockReturnValue({
    query: {
      referenda: { referendumInfoFor: subscribe },
      fellowshipReferenda: { referendumInfoFor: subscribe },
    },
  });
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

const ongoing = {
  isSome: true,
  unwrap: () => ({
    isOngoing: true,
    asOngoing: { toJSON: () => ({ live: true }) },
  }),
};
it("disposes a delayed unsubscribe handle and ignores old callbacks after a route change", async () => {
  const delayed = Promise.withResolvers(),
    oldStop = vi.fn(),
    stop = vi.fn();
  subscribe.mockReturnValueOnce(delayed.promise).mockResolvedValueOnce(stop);
  await render(0);
  await render(1);
  dispatch.mockClear();
  subscribe.mock.calls[0][1](ongoing);
  delayed.resolve(oldStop);
  await delayed.promise;
  expect(oldStop).toHaveBeenCalledOnce();
  expect(dispatch).not.toHaveBeenCalled();
  subscribe.mock.calls[1][1](ongoing);
  expect(dispatch).toHaveBeenCalledWith(
    setReferendaReferendumInfo({ live: true }),
  );
  expect(dispatch).toHaveBeenLastCalledWith({ type: "votes" });
  useFinishHeight.mockReturnValue(0);
  await render(1);
  expect(stop).toHaveBeenCalledOnce();
  expect(subscribe).toHaveBeenCalledTimes(2);
  expect(dispatch).toHaveBeenLastCalledWith(
    setReferendaReferendumInfo({ indexed: true }),
  );
});
it("does not trigger OpenGov vote loading for Fellowship", async () => {
  useReferendaPallet.mockReturnValue("fellowshipReferenda");
  await render(0);
  subscribe.mock.calls[0][1](ongoing);
  expect(dispatch).toHaveBeenCalledOnce();
  expect(dispatch).toHaveBeenCalledWith(
    setReferendaReferendumInfo({ live: true }),
  );
});
it("keeps indexed info if the subscription fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  subscribe.mockRejectedValue(new Error("offline"));
  await render(2);
  expect(dispatch).toHaveBeenCalledWith(
    setReferendaReferendumInfo({ indexed: true }),
  );
  log.mockRestore();
});
