// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { act } from "react-dom/test-utils";
import { expect, it, vi } from "vitest";
import EvidencePostProvider from "./EvidencePostProvider";
import { POST_UPDATE_ACTION, usePost, usePostDispatch } from "./index";
import { useCommentBehavior } from "./commentBehavior";
import usePostApiPath from "./usePostApiPath";

vi.mock("next-common/context/page", () => ({}));

it("renders the evidence API and comments without a page snapshot", () => {
  function Probe() {
    expect(useCommentBehavior()).toMatchObject({
      isUniversal: true,
      directPostType: null,
      mode: "discussion",
    });
    return usePostApiPath();
  }
  expect(
    renderToStaticMarkup(
      <EvidencePostProvider post={{ _id: "one" }}>
        <Probe />
      </EvidencePostProvider>,
    ),
  ).toBe("fellowship/members");
});

it("refreshes evidence and discards late updates from a previous record", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  let dispatch;
  function Probe() {
    dispatch = usePostDispatch();
    return usePost().title;
  }
  function render(id) {
    act(() =>
      root.render(
        <EvidencePostProvider post={{ _id: id, title: id }}>
          <Probe />
        </EvidencePostProvider>,
      ),
    );
  }
  try {
    render("one");
    const previous = dispatch;
    const refresh = () =>
      previous({
        type: POST_UPDATE_ACTION,
        post: { _id: "one", title: "updated" },
      });
    act(refresh);
    expect(container.textContent).toBe("updated");
    render("two");
    act(refresh);
    expect(container.textContent).toBe("two");
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
