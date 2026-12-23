// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { useChainSettings } from "next-common/context/chain";
import {
  usePostTitle,
  usePost,
  usePostResource,
  usePostDispatch,
  POST_UPDATE_ACTION,
} from "next-common/context/post";
import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import useBreadcrumbs from "next-common/components/layout/DetailLayout/useBreadcrumbs";
import { useUser } from "next-common/context/user";
import { useIsPostAuthor } from "next-common/context/post/useIsPostAuthor";
import DiscussionDetailPage from "./detailPage";
import { useArticleMenu } from "next-common/components/articleMoreMenu/slot";

vi.mock("next-common/context/chain", () => ({ useChainSettings: vi.fn() }));
vi.mock("next-common/components/loading", () => ({ default: () => "Loading" }));
vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ id: "99" }),
  usePageProperties: () => ({ type: "posts" }),
  useDetailType: () => "posts",
}));
vi.mock("next-common/context/user", () => ({ useUser: vi.fn() }));
vi.mock("next-common/utils", () => ({
  isAddressInGroup: vi.fn(),
  isSameAddress: vi.fn(),
}));
vi.mock("next-common/components/layout/DetailLayout", () => ({
  default: function Layout({ seoInfo, children }) {
    const crumbs = useBreadcrumbs();
    return (
      <main
        data-title={seoInfo.title}
        data-desc={seoInfo.desc}
        data-crumb={crumbs[1].content}
        data-path={crumbs[0].path}
      >
        {children}
      </main>
    );
  },
}));
vi.mock("next-common/components/notFoundDetail", () => ({
  default: ({ breadcrumbItems }) => (
    <a href={breadcrumbItems[0].path}>{breadcrumbItems[0].content}</a>
  ),
}));
vi.mock("next-common/components/detail/common/Title", () => ({
  default: function Title() {
    return <h1>{usePostTitle()}</h1>;
  },
}));
vi.mock("next-common/components/detail/container/Meta", () => ({
  default: ({ state }) => state ?? null,
}));
vi.mock("next-common/components/detail/maliciousHead", () => ({
  default: () => "Warning",
}));
vi.mock("next-common/components/post/postEdit", () => ({
  default: ({ setIsEdit }) => (
    <button onClick={() => setIsEdit(false)}>Cancel</button>
  ),
}));
vi.mock(
  "next-common/components/articleMoreMenu/discussionArticleMoreMenu",
  () => ({
    default: ({ setIsEdit }) => (
      <button onClick={() => setIsEdit(true)}>Edit</button>
    ),
  }),
);
vi.mock("next-common/components/articleContent", () => ({
  default: function Article({ setIsEdit }) {
    const Menu = useArticleMenu();
    return <Menu setIsEdit={setIsEdit} />;
  },
}));
vi.mock("next-common/sima/components/post/detailItem/articleContent", () => ({
  default: () => "Append",
}));
vi.mock("next-common/noSima/context/articleActionsProvider", () => ({
  OffChainArticleActionsProvider: "article",
}));
vi.mock("next-common/noSima/context/commentActionsProvider", () => ({
  OffChainCommentActionsProvider: "section",
}));
vi.mock(
  "next-common/sima/components/post/context/articleActionsProvider",
  () => ({ DiscussionArticleActionsProvider: "aside" }),
);
vi.mock(
  "next-common/sima/components/post/context/commentActionsProvider",
  () => ({ DiscussionCommentActionsProvider: "div" }),
);
vi.mock("next-common/context/proxy", () => ({ GeneralProxiesProvider: "nav" }));
vi.mock("next-common/components/detail/common/contentWithComment", () => ({
  default: function Comments({ children }) {
    const post = usePost();
    const resource = usePostResource();
    snapshot = {
      api: usePostApiPath(),
      behavior: useCommentBehavior(),
      isAuthor: useIsPostAuthor(),
      share: resource.capabilities.getShareText(post),
      dispatch: usePostDispatch(),
    };
    return <div data-comments="">{children}</div>;
  },
}));

const post = {
  _id: "one",
  postUid: 0,
  title: " Title ",
  content: "body",
  author: { username: "Alice" },
};
let container, root, snapshot;
function render(detail) {
  act(() => root.render(<DiscussionDetailPage detail={detail} />));
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  snapshot = null;
  useChainSettings.mockReturnValue({ sima: true });
});
afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("uses the resource for title, sharing, comment behavior, API and UID zero", () => {
  render(post);
  expect(container.querySelector("main").dataset).toMatchObject({
    title: "Title",
    desc: "body",
    crumb: "#0",
    path: "/discussions",
  });
  expect(
    container.querySelector("article section [data-comments] h1").textContent,
  ).toBe("Title");
  expect(snapshot).toMatchObject({
    api: "posts",
    share: "[polkadot] Title",
    behavior: {
      detailType: "posts",
      mode: "discussion",
      directPostType: "post",
      isUniversal: false,
      shouldUsePostDataSourceForSima: true,
    },
  });
});
it("renders the missing discussion breadcrumb without actions", () => {
  render(null);
  expect(container.querySelector("a").getAttribute("href")).toBe(
    "/discussions",
  );
  expect(snapshot).toBeNull();
});
it("keeps SEO and title in sync after an edit and tolerates a malformed title", () => {
  render({ ...post, title: [], postUid: undefined, isMalicious: true });
  expect(container.querySelector("h1").textContent).toBe("--");
  expect(container.textContent).toContain("Warning");
  expect(container.querySelector("main").dataset.crumb).toBe("#99");
  act(() =>
    snapshot.dispatch({
      type: POST_UPDATE_ACTION,
      post: { ...post, title: "Updated" },
    }),
  );
  expect(container.querySelector("main").dataset.title).toBe("Updated");
  expect(snapshot.share).toBe("[polkadot] Updated");
});
it("resets the editor and ignores a late reload after changing discussions", async () => {
  render(post);
  const old = snapshot.dispatch;
  await act(async () => {
    container.querySelector("button").click();
    await vi.dynamicImportSettled();
  });
  expect(container.textContent).toBe("Cancel");
  render({ ...post, _id: "two", postUid: 1, title: "New" });
  act(() => old({ type: POST_UPDATE_ACTION, post }));
  expect(container.textContent).toBe("NewEdit");
});
it.each([
  [true, "sima", true],
  [false, "sima", false],
  [true, undefined, false],
  [false, undefined, false],
])(
  "selects the right providers for chain setting %s and source %s",
  async (sima, dataSource, expected) => {
    useChainSettings.mockReturnValue({ sima });
    render({
      ...post,
      dataSource,
      onchainData: { state: { name: "Archived" } },
    });
    await act(async () => vi.dynamicImportSettled());
    expect(!!container.querySelector("aside nav [data-comments]")).toBe(
      expected,
    );
    expect(!!container.querySelector("article section [data-comments]")).toBe(
      !expected,
    );
    expect(container.textContent).toContain(expected ? "Append" : "Edit");
    expect(container.textContent).toContain("Archived");
  },
);
it.each([
  [undefined, { username: "Alice" }, true],
  [undefined, { username: "Bob" }, false],
  ["sima", { username: "Alice" }, false],
  ["sima", { address: "address" }, true],
  ["sima", null, false],
])("resolves %s authorship for %j", (dataSource, user, expected) => {
  useUser.mockReturnValue(user);
  render({ ...post, dataSource, proposer: "address" });
  expect(snapshot.isAuthor).toBe(expected);
});
it("does not match absent usernames", () => {
  useUser.mockReturnValue({});
  render({ ...post, author: null });
  expect(snapshot.isAuthor).toBe(false);
});
