// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import {
  usePostTitle,
  usePostState,
  usePost,
  usePostResource,
} from "next-common/context/post";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import { useIsPostAuthor } from "next-common/context/post/useIsPostAuthor";
import { useUser } from "next-common/context/user";
import useBreadcrumbs from "next-common/components/layout/DetailLayout/useBreadcrumbs";
import useSubFellowshipCoreMember from "next-common/hooks/fellowship/core/useSubFellowshipCoreMember";
import useSubCollectiveRank from "next-common/hooks/collectives/useSubCollectiveRank";
import useCoreFellowshipParams from "next-common/hooks/fellowship/core/useCoreFellowshipParams";
import FellowshipApplicationDetailPage from "./detail";
import Applicant from "./applicant";
import { useArticleMenu } from "next-common/components/articleMoreMenu/slot";

vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ id: "99" }),
  usePageProperties: () => ({}),
  useDetailType: () => "fellowship/applications",
}));
vi.mock("next-common/context/user", () => ({ useUser: vi.fn() }));
vi.mock("next-common/utils", () => ({
  addressEllipsis: (address) => address?.slice(0, 4),
}));
vi.mock("next-common/components/layout/DetailLayout", () => ({
  default: function Layout({ seoInfo, children }) {
    const crumbs = useBreadcrumbs();
    return (
      <main data-title={seoInfo.title} data-crumb={crumbs.at(-1).content}>
        {children}
      </main>
    );
  },
}));
vi.mock("next-common/components/notFoundDetail", () => ({
  default: ({ breadcrumbItems }) =>
    breadcrumbItems.map((item) => item.path).join(","),
}));
vi.mock("next-common/components/detail/common/Title", () => ({
  default: function Title() {
    return <h1>{usePostTitle()}</h1>;
  },
}));
vi.mock("next-common/components/detail/container/Meta", () => ({
  default: function Meta() {
    return <span>{usePostState()}</span>;
  },
}));
vi.mock("next-common/components/detail/maliciousHead", () => ({
  default: () => null,
}));
vi.mock("next-common/components/loading", () => ({ default: () => "Loading" }));
vi.mock("next-common/components/post/postEdit", () => ({
  default: () => "Editor",
}));
vi.mock("next-common/noSima/context/articleActionsProvider", () => ({
  OffChainArticleActionsProvider: "article",
}));
vi.mock("next-common/noSima/context/commentActionsProvider", () => ({
  OffChainCommentActionsProvider: "section",
}));
vi.mock("next-common/components/detail/common/contentWithComment", () => ({
  default: function Comments({ children }) {
    const post = usePost();
    snapshot = {
      behavior: useCommentBehavior(),
      apiPath: usePostApiPath(),
      author: useIsPostAuthor(),
      share: usePostResource().capabilities.getShareText(post),
    };
    return children;
  },
}));
vi.mock(
  "next-common/components/articleMoreMenu/fellowshipApplicationArticleMoreMenu",
  () => ({
    default: ({ setIsEdit }) => (
      <button onClick={() => setIsEdit(true)}>Edit</button>
    ),
  }),
);
vi.mock("./articleContent", () => ({
  default: function Body({ setIsEdit }) {
    const post = usePost();
    const Menu = useArticleMenu();
    return (
      <>
        <Menu setIsEdit={setIsEdit} />
        <Applicant address={post.applicant} status={post.status} />
      </>
    );
  },
}));
vi.mock("next-common/context/collectives/collectives", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/user/addressAvatar", () => ({
  default: () => null,
}));
vi.mock("./identityInfo", () => ({ default: ({ address }) => address }));
vi.mock("./induct", () => ({ default: () => "Induct action" }));
vi.mock("../rank", () => ({ default: ({ rank }) => `Rank ${rank}` }));
vi.mock("next-common/lib/button/primary", () => ({ default: "button" }));
vi.mock(
  "next-common/components/collectives/core/member/promotionPeriod",
  () => ({ default: () => "Promotion" }),
);
vi.mock(
  "next-common/components/collectives/core/member/demotionPeriod",
  () => ({ default: () => "Demotion" }),
);
vi.mock("next-common/hooks/fellowship/core/useSubFellowshipCoreMember", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/hooks/collectives/useSubCollectiveRank", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/hooks/fellowship/core/useCoreFellowshipParams", () => ({
  default: vi.fn(),
}));

let root, container, snapshot;
const detail = {
  _id: "first",
  applicationUid: 0,
  title: " Application ",
  status: "new",
  proposer: "Alice",
  applicant: "Bob12345",
};
function render(post) {
  act(() => root.render(<FellowshipApplicationDetailPage detail={post} />));
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  snapshot = null;
  useSubFellowshipCoreMember.mockReturnValue({
    member: { lastProof: 10 },
    isLoading: false,
  });
  useSubCollectiveRank.mockReturnValue({ rank: 0, loading: false });
  useCoreFellowshipParams.mockReturnValue({ params: {}, isLoading: false });
});
afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("uses the applicant in the breadcrumb and the proposer for authorship", () => {
  useUser.mockReturnValue({ address: "Alice" });
  render(detail);
  expect(container.querySelector("main").dataset).toMatchObject({
    title: "Application",
    crumb: "Bob1",
  });
  expect(container.querySelector("article section h1").textContent).toBe(
    "Application",
  );
  expect(snapshot).toMatchObject({
    author: true,
    apiPath: "fellowship/applications",
    share: "[polkadot] Application",
    behavior: {
      detailType: "fellowship/applications",
      mode: "discussion",
      directPostType: "fellowshipApplication",
    },
  });
  expect(container.textContent).toContain("Induct action");
  useUser.mockReturnValue({ address: detail.applicant });
  render(detail);
  expect(snapshot.author).toBe(false);
});
it("resets editing and handles missing applicant and title on navigation", async () => {
  render(detail);
  await act(async () => {
    container.querySelector("button").click();
    await vi.dynamicImportSettled();
  });
  expect(container.textContent).toBe("Editor");
  render({ ...detail, _id: "second", title: [], applicant: null });
  expect(container.querySelector("main").dataset).toMatchObject({
    title: "--",
    crumb: "#0",
  });
});
it("preserves the missing page path", () => {
  render(null);
  expect(container.textContent).toBe("/fellowship,/fellowship/applications");
  expect(snapshot).toBeNull();
});
it.each(["rejected", "closed", "invalid", "timedOut"])(
  "does not expose induction or load membership for %s",
  (status) => {
    render({ ...detail, status });
    expect(container.textContent).toContain(status);
    expect(container.textContent).toContain(detail.applicant);
    expect(container.textContent).not.toContain("Induct action");
    expect(useSubCollectiveRank).not.toHaveBeenCalled();
    expect(useSubFellowshipCoreMember).not.toHaveBeenCalled();
  },
);
it("keeps the applicant visible during rank loading, preserves zero and hides periods after removal", () => {
  const inducted = { ...detail, status: "inducted" };
  useSubCollectiveRank.mockReturnValueOnce({ loading: true });
  render(inducted);
  expect(container.textContent).toContain(detail.applicant);
  expect(useCoreFellowshipParams).not.toHaveBeenCalled();
  render(inducted);
  expect(container.textContent).toContain("Rank 0");
  expect(container.textContent).toContain("Demotion");
  expect(container.textContent).not.toContain("Promotion");
  useSubCollectiveRank.mockReturnValue({ rank: 2, loading: false });
  render(inducted);
  expect(container.textContent).toContain("Promotion");
  useSubFellowshipCoreMember.mockReturnValue({
    member: null,
    isLoading: false,
  });
  render(inducted);
  expect(container.textContent).toContain("Inducted");
  expect(container.textContent).not.toContain("Demotion");
});
