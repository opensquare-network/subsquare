// @vitest-environment jsdom
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePostResource } from "next-common/context/post";
import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import { usePolkassemblyPostData } from "next-common/hooks/polkassembly/usePolkassemblyPostData";
import PolkassemblyDetailPage from "./detailPage";
import PolkassemblyCommentButton from "./comment/commentButton";

let root, container, backup;
vi.mock("next-common/context/page", () => ({ usePageProperties: () => ({}) }));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ usePolkassemblyBackupData: backup }),
}));
vi.mock("next-common/lib/button/primary", () => ({ default: "button" }));
vi.mock("next-common/services/address", () => ({}));
vi.mock("next-common/utils", () => ({}));
vi.mock("next-common/utils/motion", () => ({}));
vi.mock("next-common/utils/post", () => ({}));
vi.mock("next-common/utils/viewfuncs/postUpdatedTime", () => ({}));
vi.mock("next-common/hooks/common/useDetailPageSeoInfo", () => ({
  default: () => ({}),
}));
vi.mock("next-common/components/layout/DetailLayout", () => ({
  default: ({ seoInfo, children }) => (
    <main title={seoInfo.title}>{children}</main>
  ),
}));
vi.mock("next-common/components/notFoundDetail", () => ({
  default: ({ breadcrumbItems }) => (
    <a href={breadcrumbItems[0].path}>Missing</a>
  ),
}));
vi.mock("next-common/hooks/polkassembly/usePolkassemblyPostData", () => ({
  usePolkassemblyPostData: vi.fn(() => ({})),
}));
vi.mock("next-common/hooks/polkassembly/usePolkassemblyCommentReply", () => ({
  PolkassemblyCommentRepliesProvider: ({ children }) => children,
}));
vi.mock("./comment", () => ({ default: () => <PolkassemblyCommentButton /> }));
vi.mock("./detailItem", () => ({
  default: function Article() {
    const [open, setOpen] = useState(false);
    const { capabilities } = usePostResource();
    const { isPolkassemblyDiscussion } = useCommentBehavior();
    return (
      <button
        disabled={!isPolkassemblyDiscussion}
        onClick={() => setOpen(true)}
      >
        {open ? "open" : capabilities.getShareText({ title: " Hello " })}
      </button>
    );
  },
}));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  backup = false;
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
function render(detail) {
  act(() => root.render(<PolkassemblyDetailPage detail={detail} />));
}

it("resets local article state on navigation and preserves external links for zero", () => {
  const detail = { polkassemblyId: 0, title: " Hello " };
  render(detail);
  expect(container.querySelector("main").title).toBe("Hello");
  expect(container.querySelector("a").href).toBe(
    "https://polkadot.polkassembly.io/post/0",
  );
  const button = () => container.querySelector("button");
  act(() => button().click());
  render({ ...detail });
  expect(button().textContent).toBe("open");
  backup = true;
  render({ polkassemblyId: 7, title: [] });
  expect(button().textContent).toBe("[polkadot] Hello");
  expect(container.querySelector("main").title).toBe("--");
  expect(container.querySelector("a")).toBeNull();
  expect(usePolkassemblyPostData).toHaveBeenLastCalledWith({
    polkassemblyId: 7,
  });
});

it("renders only the list breadcrumb when the post is missing", () => {
  render(null);
  expect(container.querySelector("a").getAttribute("href")).toBe(
    "/polkassembly/discussions",
  );
  expect(usePolkassemblyPostData).not.toHaveBeenCalled();
});
