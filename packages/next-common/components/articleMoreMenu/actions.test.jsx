import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { PostProvider } from "next-common/context/post";
import DiscussionPostProvider from "next-common/context/post/DiscussionPostProvider";
import FellowshipApplicationPostProvider from "next-common/context/post/FellowshipApplicationPostProvider";
import { useIsPostAuthor } from "next-common/context/post/useIsPostAuthor";
import useCanEditPost from "next-common/hooks/useCanEditPost";
import { discussionResource } from "next-common/utils/discussion/postResource";
import { applicationResource } from "next-common/utils/fellowship/application/postResource";
import { evidenceResource } from "next-common/utils/fellowship/evidence/postResource";
import { getBountyDetailConfig } from "next-common/utils/treasury/bounty/detailConfig";
import createBountyPostResource from "next-common/utils/treasury/bounty/postResource";
import { getReferendumDetailConfig } from "next-common/utils/referendum/detailConfig";
import createReferendumPostResource from "next-common/utils/referendum/postResource";
import PostEditedMarker from "next-common/sima/components/postEditedMarker";
import { PostContextMenu } from "next-common/sima/components/contentMenu";
import PostEdit from "../post/postEdit";
import ArticleMoreMenu from "./index";
import { ArticleMenuProvider } from "./slot";
import DiscussionMenu from "./discussionArticleMoreMenu";
import ApplicationMenu from "./fellowshipApplicationArticleMoreMenu";
import ReferendaMenu from "./referendaArticleMoreMenu";
import BountyMenu from "./treasuryBountyArticleMoreMenu";

let user, isAdmin, proxies, sima, input, appendants;
const provideContext = vi.fn();
vi.mock("next-common/context/page", () => ({}));
vi.mock("next-common/context/user", () => ({ useUser: () => user }));
vi.mock("next-common/context/connectedAccount", () => ({}));
vi.mock("next-common/context/proxy", () => ({
  useMyProxied: () => ({ proxies }),
}));
vi.mock("next-common/hooks/useIsAdmin", () => ({ default: () => isAdmin }));
vi.mock("next-common/utils", () => ({
  isAddressInGroup: (address, group) => !!group?.includes(address),
  isSameAddress: (a, b) => !!a && a === b,
}));
vi.mock("next-common/sima/context/articleActions", () => ({
  useArticleActions: () => ({ provideContext }),
}));
vi.mock("next-common/sima/hooks/useShouldUseSimaPostEdit", () => ({
  default: () => sima,
}));
vi.mock("next-common/lib/input", () => ({ default: () => null }));
vi.mock("../editInput", () => ({
  default: (props) => {
    input = props;
    return null;
  },
}));
vi.mock("../uploadBanner/toggleText", () => ({ default: () => null }));
vi.mock("../uploadBanner/uploader", () => ({ default: () => null }));
vi.mock("../post/postLabel", () => ({ default: () => "labels" }));
vi.mock("../form/item", () => ({ default: ({ children }) => children }));
vi.mock(
  "next-common/sima/components/editedHistory/editedHistoryDropdown",
  () => ({
    default: ({ historyUrl }) => historyUrl,
    PlainEditedMarker: () => "plain",
  }),
);
vi.mock("next-common/components/comment/context", () => ({}));
vi.mock("next-common/store/reducers/toastSlice", () => ({}));
vi.mock("next-common/noSima/actions/markSpamComment", () => ({}));
vi.mock("next-common/hooks/useEnsureLogin", () => ({}));
vi.mock("next-common/lib/dynamic/popup", () => ({ default: () => () => null }));
vi.mock("next-common/components/internalDropdown/styled", () => ({
  OptionWrapper: ({ children }) => children,
  OptionItem: ({ children, onClick }) => (onClick ? children : null),
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("@osn/icons/subsquare", () => ({
  SystemMore: () => null,
  SystemCancel: () => null,
  SystemInvalid: () => null,
  SystemTimeout: () => null,
  SystemClose: () => null,
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => ({
    newProposalQuickStart: { cancelReferendum: true, killReferendum: true },
  }),
}));
vi.mock("next-common/context/bountyAppendants", () => ({
  useBountyAppendantsContext: () => ({ appendants }),
}));
vi.mock("next-common/context/referendaAppendants", () => ({
  useReferendaAppendantsContext: () => ({ appendants }),
}));
vi.mock("./common", () => ({
  EditMenuItem: () => "edit",
  ReportMenu: () => "report",
  LinkOrUnlinkMenu: () => "bind",
  AppendMenuItem: () => "append",
  LinkMenuItem: () => "link",
  UnlinkMenuItem: () => "unlink",
  PostHideMenu: () => "hide",
  PostDeleteMenu: () => "delete",
  AppendReferendaMenu: () => "referendum",
  AppendBountyMenu: () => "bounty",
  CancelReferendumMenu: () => "cancel",
  KillReferendumMenu: () => "kill",
  SetRuntimeReleaseLinkMenu: () => "release",
}));

const referendum = (pallet) =>
  createReferendumPostResource(getReferendumDetailConfig(pallet));
const bounty = (pallet) =>
  createBountyPostResource(getBountyDetailConfig(pallet));
const proposal = referendum("referenda");
const author = { address: "alice", username: "Alice" };
const post = {
  title: "Title",
  proposer: "alice",
  authors: ["alice"],
  author,
  labels: ["A"],
};

function render(resource, child, detail = post) {
  return renderToStaticMarkup(
    <PostProvider resource={resource} post={detail}>
      {child}
    </PostProvider>,
  ).replace(/<[^>]+>/g, "");
}
beforeEach(() => {
  user = author;
  proxies = [];
  appendants = [];
  isAdmin = false;
  sima = false;
  provideContext.mockClear();
});

it("keeps the default menu when an unrelated resource supports deletion", () => {
  const canDelete = vi.fn(() => true);
  const resource = { capabilities: { editing: { canDelete } } };
  expect(render(resource, <ArticleMoreMenu editable isAuthor />)).toBe(
    "editbindreport",
  );
  expect(canDelete).not.toHaveBeenCalled();
});

it.each([
  ["discussion", DiscussionPostProvider, "editdeletehidereport"],
  ["application", FellowshipApplicationPostProvider, "editClosereport"],
])(
  "provides the %s menu independently of the detail layout",
  (_, Provider, expected) => {
    const html = renderToStaticMarkup(
      <Provider post={{ ...post, _id: "1", status: "new" }}>
        <ArticleMoreMenu editable isAuthor />
      </Provider>,
    );
    expect(html.replace(/<[^>]+>/g, "")).toBe(expected);
  },
);

function menuFor(Menu, props = { editable: true, isAuthor: true }) {
  return (
    <ArticleMenuProvider value={Menu}>
      <ArticleMoreMenu {...props} />
    </ArticleMenuProvider>
  );
}

it.each([
  [proposal, ReferendaMenu, "editreferendumbindreportcancelkill"],
  [referendum("fellowshipReferenda"), null, "editbindreport"],
  [referendum("ambassadorReferenda"), null, "editbindreport"],
  [bounty("bounties"), BountyMenu, "editbountybindreport"],
  [bounty("multiAssetBounties"), null, "editbindreport"],
  [discussionResource, DiscussionMenu, "editdeletehidereport"],
])("renders the supplied menu for %s", (resource, Menu, expected) => {
  expect(render(resource, menuFor(Menu))).toBe(expected);
});

it("respects application status and author and admin termination permissions", () => {
  const menu = menuFor(ApplicationMenu, {});
  const active = { ...post, status: "new" };
  expect(render(applicationResource, menu, active)).toBe("Closereport");
  user = { address: "bob" };
  expect(render(applicationResource, menu, active)).toBe("report");
  isAdmin = true;
  expect(render(applicationResource, menu, active)).toBe(
    "RejectInvalidClosereport",
  );
  expect(render(applicationResource, menu, { ...post, status: "closed" })).toBe(
    "report",
  );
});

it("keeps release management for admins and hides linking after appendants", () => {
  appendants = [{}];
  isAdmin = true;
  expect(
    render(proposal, menuFor(ReferendaMenu), {
      ...post,
      trackInfo: { name: "whitelisted_caller" },
    }),
  ).toBe("editreferendumreleasereportcancelkill");
  expect(render(bounty("bounties"), menuFor(BountyMenu))).toBe(
    "editbountyreport",
  );
});

it("keeps delete off Sima discussions and limits hiding to authors and admins", () => {
  user = { username: "Bob" };
  const menu = menuFor(DiscussionMenu, {});
  expect(render(discussionResource, menu)).not.toContain("hide");
  isAdmin = true;
  expect(render(discussionResource, menu)).toContain("deletehide");
  expect(render(discussionResource, menu, { ...post, sima: true })).toContain(
    "hidereport",
  );
  expect(
    render(discussionResource, menu, { ...post, sima: true }),
  ).not.toContain("delete");
});

it("uses who for evidence and the authors group for proposals", () => {
  function Probe() {
    return String(useIsPostAuthor());
  }
  expect(render(evidenceResource, <Probe />, { ...post, who: "bob" })).toBe(
    "false",
  );
  expect(render(evidenceResource, <Probe />, { who: "alice" })).toBe("true");
  expect(render(proposal, <Probe />)).toBe("true");
  expect(render(proposal, <Probe />, { proposer: "alice" })).toBe("false");
});

it.each([
  [author, false, true, undefined],
  [{ address: "proxy" }, false, true, "alice"],
  [{ address: "admin" }, true, true, undefined],
  [{ address: "stranger" }, false, false, undefined],
  [null, false, false, undefined],
])(
  "checks Sima editing and the signed proxy field for %j",
  async (account, admin, allowed, real) => {
    user = account;
    isAdmin = admin;
    sima = true;
    proxies = account?.address === "stranger" ? [] : [{ delegator: "alice" }];
    function Editor() {
      return useCanEditPost() ? <PostEdit /> : "denied";
    }
    expect(render(proposal, <Editor />)).toBe(allowed ? "" : "denied");
    if (!allowed) return;
    expect(input.updateButtonText).toBe(real ? "Update as a proxy" : "Update");
    await input.update("body", "markdown");
    expect(provideContext).toHaveBeenCalledWith(
      post,
      expect.objectContaining({ content: "body", contentType: "markdown" }),
      real ? { address: real, section: "proxy" } : undefined,
    );
  },
);

it("keeps labels on discussions and omits proxy metadata for ordinary updates", async () => {
  expect(render(proposal, <PostEdit />)).toBe("");
  expect(render(discussionResource, <PostEdit />)).toBe("labels");
  await input.update("body", "markdown");
  expect(provideContext).toHaveBeenCalledWith(
    post,
    expect.objectContaining({ labels: ["A"] }),
    undefined,
  );
});

it("offers linking only to proposal authors and appends to existing Sima content", () => {
  const menu = <PostContextMenu isAuthor canEdit />;
  expect(render(proposal, menu)).toContain("linkedithide");
  expect(
    render(proposal, menu, {
      ...post,
      content: "body",
      isBoundDiscussion: true,
    }),
  ).toContain("unlinkappendhide");
  expect(render(discussionResource, menu)).not.toContain("link");
  expect(render(proposal, <PostContextMenu canEdit />)).not.toContain("link");
});

it("shows history only for Sima proposals, excluding linked discussions", () => {
  const source = { cid: "cid", dataSource: "sima" };
  const marker = (value) => <PostEditedMarker post={value} />;
  expect(render(proposal, marker(source))).toBe("sima/proposals/cid/history");
  expect(render(proposal, marker({ refToPost: source }))).toBe(
    "sima/proposals/cid/history",
  );
  expect(
    render(proposal, marker({ refToPost: { ...source, postType: "post" } })),
  ).toBe("plain");
  expect(render(discussionResource, marker(source))).toBe("plain");
  expect(render(proposal, marker({ cid: "cid" }))).toBe("plain");
});
