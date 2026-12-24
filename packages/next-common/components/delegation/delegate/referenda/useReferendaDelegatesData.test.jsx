// @vitest-environment jsdom
import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  dispatch: vi.fn(),
  trigger: 0,
  fetchReferendaDelegates: vi.fn((...args) => ({
    type: "fetchReferendaDelegates",
    args,
  })),
  router: {
    query: { page: "2", sort: "votes" },
    asPath: "/delegates?page=2&sort=votes",
    push: vi.fn(),
  },
}));

vi.mock("react-redux", () => ({
  useDispatch: () => mocks.dispatch,
  useSelector: () => mocks.trigger,
}));

vi.mock("next/router", () => ({
  useRouter: () => mocks.router,
}));

vi.mock("next-common/store/reducers/referenda/delegates", () => ({
  fetchReferendaDelegates: mocks.fetchReferendaDelegates,
  referendaDelegatesSelector: vi.fn(),
  referendaDelegatesTriggerUpdateSelector: vi.fn(),
}));

import { useReferendaDelegatesData } from "./useReferendaDelegatesData";

global.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function Probe({ args }) {
  useReferendaDelegatesData(args);
  return null;
}

beforeEach(() => {
  mocks.dispatch.mockClear();
  mocks.fetchReferendaDelegates.mockClear();
  mocks.trigger = 0;
  mocks.router.query = { page: "2", sort: "votes" };
  mocks.router.asPath = "/delegates?page=2&sort=votes";
  mocks.router.push.mockClear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe("useReferendaDelegatesData request contract", () => {
  it("fetches the current route sort and page with the default page size", async () => {
    await act(async () => {
      root.render(<Probe args={{ page: 2, sort: "votes" }} />);
    });

    expect(mocks.fetchReferendaDelegates).toHaveBeenCalledWith(
      "votes",
      "2",
      18,
    );
    expect(mocks.dispatch).toHaveBeenCalledWith({
      type: "fetchReferendaDelegates",
      args: ["votes", "2", 18],
    });
  });

  it("forwards an explicit page size", async () => {
    await act(async () => {
      root.render(<Probe args={{ page: 3, sort: "", pageSize: 24 }} />);
    });

    expect(mocks.fetchReferendaDelegates).toHaveBeenCalledWith(
      "votes",
      "2",
      24,
    );
  });

  it("uses the hook arguments as the request source", async () => {
    await act(async () => {
      root.render(
        <Probe args={{ page: 3, sort: "participation", pageSize: 18 }} />,
      );
    });

    expect(mocks.fetchReferendaDelegates).toHaveBeenCalledWith(
      "participation",
      3,
      18,
    );
  });

  it("does not refetch when an unrelated query key changes", async () => {
    await act(async () => {
      root.render(<Probe args={{ page: 2, sort: "votes" }} />);
    });

    mocks.router.query = { page: "2", sort: "votes", tab: "activity" };
    mocks.router.asPath = "/delegates?page=2&sort=votes&tab=activity";

    await act(async () => {
      root.render(<Probe args={{ page: 2, sort: "votes" }} />);
    });

    expect(mocks.fetchReferendaDelegates).toHaveBeenCalledOnce();
  });

  it("refetches the current arguments when the Redux trigger changes", async () => {
    await act(async () => {
      root.render(<Probe args={{ page: 3, sort: "participation" }} />);
    });

    mocks.trigger = 1;
    await act(async () => {
      root.render(<Probe args={{ page: 3, sort: "participation" }} />);
    });

    expect(mocks.fetchReferendaDelegates).toHaveBeenCalledTimes(2);
    expect(mocks.fetchReferendaDelegates).toHaveBeenLastCalledWith(
      "participation",
      3,
      18,
    );
  });
});
