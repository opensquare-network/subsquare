import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useDetailType } from "next-common/context/page";
import PublicProposal from "../../../../next/pages/democracy/proposals/[id]";
import ExternalProposal from "../../../../next/pages/democracy/externals/[id]";
import Announcement from "../../pages/components/allianceAnnouncement/detailPage";
import Discussion from "../../pages/components/discussion/detailPage";
import Application from "../../fellowship/applications/detail";

vi.mock("next-common/context/page", () => ({
  useDetailType: vi.fn(),
  usePageProperties: () => ({}),
  usePageProps: () => ({}),
}));
vi.mock("next-common/context/chain", () => ({ useChainSettings: () => ({}) }));
vi.mock("next-common/utils", () => ({ addressEllipsis: vi.fn() }));
vi.mock("next-common/hooks/common/useDetailPageSeoInfo", () => ({
  default: () => ({}),
}));
vi.mock("../../layout/DetailLayout", () => ({
  default: ({ children }) => <main>{children}</main>,
}));
vi.mock("../common/Title", () => ({ default: () => null }));
vi.mock("../common/contentWithComment", () => ({ default: "article" }));
vi.mock("../common/detailBase", () => ({
  default: ({ meta }) => meta,
  DetailContent: ({ meta }) => meta,
}));
vi.mock("../common/UpdatedTime", () => ({ default: () => "time" }));
vi.mock("./postMeta/comments", () => ({ default: () => "comments" }));
vi.mock("./postMeta/metaBase", () => ({
  default: ({ children, state }) => (
    <>
      {children}
      {state}
    </>
  ),
}));
vi.mock("../../postLabels", () => ({
  default: ({ labels }) => labels?.join(","),
}));
vi.mock("../../tags/business", () => ({ DemocracyTag: () => "Democracy" }));
vi.mock("../../tags/state/styled", () => ({
  ActiveTag: "b",
  ClosedTag: "i",
  PositiveTag: "ins",
  NegativeTag: "del",
  StartTag: "u",
  QueueingTag: "em",
  MotionTag: "s",
}));
vi.mock("../../tooltip", () => ({
  default: ({ children, content }) => <span title={content}>{children}</span>,
}));
vi.mock("../../gov2/trackTag", () => ({}));
vi.mock("../../link", () => ({}));
vi.mock("../../styled/linkInfo", () => ({}));
vi.mock("../../notFound", () => ({}));
vi.mock("../../notFoundDetail", () => ({}));
vi.mock("../../maybeSimaDiscussionArticleContent", () => ({
  default: () => null,
}));
vi.mock("next-common/noSima/context/articleActionsProvider", () => ({
  OffChainArticleActionsProvider: "section",
}));
vi.mock("next-common/noSima/context/commentActionsProvider", () => ({
  OffChainCommentActionsProvider: "aside",
}));
vi.mock("../../articleContent", () => ({ default: () => null }));
vi.mock("../../fellowship/applications/articleContent", () => ({
  default: () => null,
}));
vi.mock("../../alliance/ipfsLink", () => ({
  default: ({ cid }) => <a>{cid}</a>,
}));
vi.mock("../../pages/components/allianceAnnouncement/navigation", () => ({
  default: () => null,
}));
vi.mock("../../pages/components/allianceAnnouncement/tabs", () => ({
  default: () => null,
}));
vi.mock("next-common/hooks/alliance/useSubscribeAnnouncement", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/services/serverSide/postDetail", () => ({
  getPostDetailServerSideProps: vi.fn(),
}));
vi.mock(
  "next-common/hooks/democracy/proposal/useSubscribeDemocracyProposal",
  () => ({ default: vi.fn() }),
);
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));
vi.mock("react-redux", () => ({ useSelector: () => 6000 }));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  MigrationConditionalApiProvider: () => null,
}));
vi.mock("../maybeSimaContent", () => ({ default: "section" }));
vi.mock("../navigation/democracyProposal", () => ({ default: () => null }));
vi.mock("../navigation/external", () => ({ default: () => null }));
vi.mock("../../democracy/publicProposal/checkUnFinalized", () => ({
  default: () => null,
}));
vi.mock("../../pages/components/external/checkUnFinalized", () => ({
  default: () => null,
}));
vi.mock("../../pages/components/democracyProposal/publicTabs", () => ({
  default: () => null,
}));
vi.mock("../../pages/components/democracyProposal/externalTabs", () => ({
  default: () => null,
}));
vi.mock("../../publicProposal/second", () => ({ default: () => null }));

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

function render(Page, type, detail) {
  useDetailType.mockReturnValue(type);
  return renderToStaticMarkup(
    <Page detail={{ labels: ["label"], ...detail }} />,
  );
}

it.each([
  ["democracy/proposals", PublicProposal, "scheduled for voting"],
  ["democracy/externals", ExternalProposal, "scheduled for decision"],
])("shows the %s label and its own status tooltip", (type, Page, tooltip) => {
  const html = render(Page, type, {
    onchainData: { state: { state: "Tabled", name: "Removed" } },
  });
  expect(html).toContain("<div>Democracy</div>timecommentslabel");
  expect(html).toContain(tooltip);
  expect(html).toContain("<ins>Tabled</ins>");
  expect(render(Page, type, { onchainData: {} })).toContain(
    "<div>Democracy</div>timecommentslabel</article>",
  );
});

it("places the IPFS link before the labels and shows the announcement state by name", () => {
  expect(
    render(Announcement, "alliance/announcements", {
      onchainData: { cid: "bafy", state: { name: "Removed" } },
    }),
  ).toContain("timecomments<a>bafy</a>label<del>Removed</del>");
});

it("uses the application status even if the post also has an on-chain state", () => {
  expect(
    render(Application, "fellowship/applications", {
      status: "new",
      onchainData: { state: { state: "Removed" } },
    }),
  ).toContain("timecommentslabel<b>active</b>");
});

it("keeps discussion metadata plain with optional state", () => {
  expect(render(Discussion, "posts", {})).toContain(
    "timecommentslabel</article>",
  );
  expect(
    render(Discussion, "posts", {
      onchainData: { state: { name: "Archived" } },
    }),
  ).toContain("timecommentslabel<i>Archived</i>");
});
