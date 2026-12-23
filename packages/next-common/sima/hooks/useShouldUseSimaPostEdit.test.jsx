import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { PostProvider } from "next-common/context/post";
import PostEdit from "next-common/components/post/postEdit";
import ArticleActionsContext from "../context/articleActions";
import useShouldUseSimaPostEdit from "./useShouldUseSimaPostEdit";

let input;
vi.mock("next-common/context/user", () => ({
  useUser: () => ({ address: "proxy" }),
}));
vi.mock("next-common/context/connectedAccount", () => ({}));
vi.mock("next-common/context/proxy", () => ({
  useMyProxied: () => ({ proxies: [{ delegator: "alice" }] }),
}));
vi.mock("next-common/hooks/useIsAdmin", () => ({ default: () => false }));
vi.mock("next-common/utils", () => ({
  isAddressInGroup: (address, group) => group.includes(address),
  isSameAddress: (a, b) => a === b,
}));
vi.mock("next-common/lib/input", () => ({ default: () => null }));
vi.mock("next-common/components/uploadBanner/toggleText", () => ({
  default: () => null,
}));
vi.mock("next-common/components/uploadBanner/uploader", () => ({
  default: () => null,
}));
vi.mock("next-common/components/post/postLabel", () => ({
  default: () => null,
}));
vi.mock("next-common/components/form/item", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/editInput", () => ({
  default: (props) => {
    input = props;
    return null;
  },
}));

function EditMode() {
  return useShouldUseSimaPostEdit() ? "sima" : "offchain";
}

function render(post, supportSima, child, provideContext) {
  return renderToStaticMarkup(
    <PostProvider post={post}>
      <ArticleActionsContext.Provider value={{ supportSima, provideContext }}>
        {child}
      </ArticleActionsContext.Provider>
    </PostProvider>,
  );
}

const discussion = { postType: "post" };
const simaDiscussion = { ...discussion, dataSource: "sima" };
const proposal = { postType: "referendaReferendum" };

it.each([
  [true, discussion, "offchain"],
  [true, { ...discussion, dataSource: "subsquare" }, "offchain"],
  [true, simaDiscussion, "sima"],
  [true, { postType: "posts" }, "sima"],
  [true, proposal, "sima"],
  [true, undefined, "sima"],
  [false, simaDiscussion, "offchain"],
  [undefined, proposal, "offchain"],
])(
  "selects the editor with supportSima=%s and refToPost=%j",
  (supportSima, refToPost, mode) => {
    const post = { dataSource: "sima", refToPost };
    expect(render(post, supportSima, <EditMode />)).toBe(mode);
  },
);

it("keeps the SIMA default while the post is unavailable", () => {
  expect(render(null, true, <EditMode />)).toBe("sima");
});

it.each([
  [true, discussion, undefined],
  [true, proposal, { address: "alice", section: "proxy" }],
  [false, proposal, undefined],
])(
  "only passes the proxy to SIMA edits with supportSima=%s and refToPost=%j",
  async (supportSima, refToPost, real) => {
    const post = { proposer: "alice", authors: ["alice"], refToPost };
    const provideContext = vi.fn();
    render(post, supportSima, <PostEdit />, provideContext);
    expect(input.updateButtonText).toBe(real ? "Update as a proxy" : undefined);
    await input.update("body", "markdown");
    expect(provideContext).toHaveBeenCalledWith(
      post,
      expect.objectContaining({ content: "body", contentType: "markdown" }),
      real,
    );
  },
);
