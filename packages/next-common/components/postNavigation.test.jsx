import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import PageProvider from "next-common/context/page";
import { PostProvider } from "next-common/context/post";
import { getBountyDetailConfig } from "next-common/utils/treasury/bounty/detailConfig";
import createBountyPostResource from "next-common/utils/treasury/bounty/postResource";
import { getChildBountyDetailConfig } from "next-common/utils/treasury/childBounty/detailConfig";
import createChildBountyPostResource from "next-common/utils/treasury/childBounty/postResource";
import { getTreasuryProposalDetailConfig } from "next-common/utils/treasury/proposal/detailConfig";
import createTreasuryProposalPostResource from "next-common/utils/treasury/proposal/postResource";
import { tipPostResource } from "next-common/utils/treasury/tip/postResource";
import { getMotionDetailConfig } from "next-common/utils/motion/detailConfig";
import createMotionPostResource from "next-common/utils/motion/postResource";
import { getReferendumDetailConfig } from "next-common/utils/referendum/detailConfig";
import createReferendumPostResource from "next-common/utils/referendum/postResource";
import { democracyReferendumResource as democracy } from "next-common/utils/democracy/referendum/postResource";
import {
  publicProposalConfig,
  externalProposalConfig,
} from "next-common/utils/democracy/proposal/detailConfig";
import createDemocracyProposalPostResource from "next-common/utils/democracy/proposal/postResource";
import { polkassemblyResource } from "next-common/utils/polkassembly/postResource";
import useShowTranslations from "next-common/hooks/useShowTranslations";
import { PolkassemblyCommentSource } from "./comment/commentSource";
import PostDataSource from "./postDataSource";
import PostUser from "./detail/container/postMeta/postUser";
import FellowshipLayout from "./fellowship/salary/cycles/layout";
import SecretaryLayout from "./secretary/salary/cycles/layout";

let settings, section;
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => settings,
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => settings,
}));
vi.mock("next-common/context/collectives/collectives", () => ({
  useCollectivesSection: () => section,
}));
vi.mock("next-common/services/address", () => ({}));
vi.mock("next-common/utils", () => ({ cn: () => "" }));
vi.mock("next-common/utils/motion", () => ({}));
vi.mock("next-common/utils/post", () => ({}));
vi.mock("next-common/utils/viewfuncs/postUpdatedTime", () => ({}));
vi.mock("next-common/hooks/usePostComments", () => ({}));
vi.mock("./comment/context", () => ({ useComment: () => ({ id: 0 }) }));
vi.mock("./links/iconLink", () => ({ default: () => null }));
vi.mock("./externalLink", () => ({ default: ({ href }) => <a href={href} /> }));
vi.mock("./tooltip", () => ({ default: ({ children }) => children }));
vi.mock("@osn/icons/subsquare", () => ({
  LinkPolkassembly: () => "icon",
  LinkSubscan: () => null,
  LinkNeckwork: () => null,
  ProjectIconVaraLight: () => null,
}));
vi.mock("next-common/utils/hooks/useScreenSize", () => ({
  useScreenSize: () => ({ sm: true }),
}));
vi.mock("./user/polkassemblyUser", () => ({
  default: ({ user, maxWidth }) => `PA ${user.username} ${maxWidth}`,
}));
vi.mock("./user/systemUser", () => ({
  default: ({ user }) => `system ${user.username}`,
}));
vi.mock("./user/addressUser", () => ({ default: ({ add }) => add }));
vi.mock("./layout/baseLayout", () => ({ default: ({ children }) => children }));
vi.mock("./layout/DetailLayout/breadcrumbs", async () => {
  const { default: useBreadcrumbs } = await import(
    "./layout/DetailLayout/useBreadcrumbs"
  );
  return {
    default: function Breadcrumbs({ breadcrumbs }) {
      const items = useBreadcrumbs();
      return (breadcrumbs ?? items)
        ?.map((item) => item.path ?? item.content)
        .join(" ");
    },
  };
});

const referendum = (pallet) =>
  createReferendumPostResource(getReferendumDetailConfig(pallet));
const motion = (pallet) =>
  createMotionPostResource(getMotionDetailConfig(pallet));
const treasury = (pallet) =>
  createTreasuryProposalPostResource(getTreasuryProposalDetailConfig(pallet));
const bounty = (pallet) =>
  createBountyPostResource(getBountyDetailConfig(pallet));
const child = (pallet) =>
  createChildBountyPostResource(getChildBountyDetailConfig(pallet));
const openGov = referendum("referenda");
function render(resource, post, component) {
  return renderToStaticMarkup(
    <PostProvider post={post} resource={resource}>
      {component}
    </PostProvider>,
  );
}
beforeEach(() => {
  vi.stubGlobal("React", React);
  settings = {
    integrations: {
      subscan: true,
      neckwork: { domain: "hydration-explorer" },
      varaExplorer: true,
    },
    assethubMigration: {
      migrated: true,
      timestamp: 100,
      subscanAssethubDomain: "assethub",
    },
    translations: { referenda: true },
  };
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  [openGov, { referendumIndex: 0 }, "referenda/0"],
  [democracy, { referendumIndex: 0 }, "referendum/0"],
  [
    createDemocracyProposalPostResource(publicProposalConfig),
    { proposalIndex: 0 },
    "proposal/0",
  ],
  [motion("council"), { motionIndex: 0 }, "motion/0"],
  [motion("generalCouncil"), { motionIndex: 1 }, "motion/1"],
  [motion("technicalCommittee"), { motionIndex: 0 }, "tech/0"],
  [motion("technicalCollective"), { motionIndex: 2 }, "tech/2"],
  [treasury("treasury"), { proposalIndex: 0 }, "treasury/0"],
  [bounty("bounties"), { bountyIndex: 0 }, "bounty/0"],
  [child("childBounties"), { index: 0, parentBountyId: 7 }, "child_bounty/0"],
  [tipPostResource, { hash: "0x123", index: 1 }, "tip/0x123"],
  [polkassemblyResource, { polkassemblyId: 0 }, "post/0"],
])("links the original comment on %s", (resource, post, path) => {
  expect(render(resource, post, <PolkassemblyCommentSource />)).toContain(
    `https://polkadot.polkassembly.io/${path}#0`,
  );
  settings.usePolkassemblyBackupData = true;
  expect(render(resource, post, <PolkassemblyCommentSource />)).toBe("icon");
});

it("preserves historical Subscan domains, explorer paths and zero indices", () => {
  const links = (resource, blockTime) =>
    render(
      resource,
      { referendumIndex: 0, indexer: { blockTime } },
      <PostDataSource />,
    );
  expect(links(openGov, 99)).toContain(
    "https://polkadot.subscan.io/referenda_v2/0",
  );
  expect(links(openGov, 100)).toContain(
    "https://assethub.subscan.io/referenda_v2/0",
  );
  expect(links(openGov, 100)).toContain(
    "https://hydration-explorer.neckwork.net/referendum/opengov/0",
  );
  expect(links(openGov, 100)).toContain(
    "https://explorer.vara.network/referenda/0",
  );
  expect(links(democracy, 99)).toContain(
    "https://polkadot.subscan.io/referenda/0",
  );
  expect(links(democracy, 99)).toContain(
    "https://hydration-explorer.neckwork.net/referendum/democracy/0",
  );
  expect(links(democracy, 99)).not.toContain("vara.network");
  settings.integrations = {};
  expect(links(openGov, 100)).toBe("");
});

it.each([
  referendum("fellowshipReferenda"),
  referendum("ambassadorReferenda"),
  motion("financialCouncil"),
  treasury("communityTreasury"),
  bounty("multiAssetBounties"),
  child("multiAssetBounties"),
  createDemocracyProposalPostResource(externalProposalConfig),
])(
  "does not send unsupported records to a different explorer for $detailType",
  (resource) => {
    expect(render(resource, { referendumIndex: 0 }, <PostDataSource />)).toBe(
      "",
    );
    expect(
      render(resource, { proposalIndex: 0 }, <PolkassemblyCommentSource />),
    ).toBe("icon");
  },
);

it("omits incomplete links and uses the historical Democracy index", () => {
  expect(render(openGov, {}, <PostDataSource />)).toBe("");
  expect(render(openGov, {}, <PolkassemblyCommentSource />)).toBe("icon");
  const post = { onchainData: { referendumIndex: 0 } };
  expect(render(democracy, post, <PostDataSource />)).toContain(
    "subscan.io/referenda/0",
  );
  expect(render(democracy, post, <PolkassemblyCommentSource />)).toContain(
    "polkassembly.io/referendum/0#0",
  );
});

it("enables translations on configured OpenGov chains", () => {
  function Probe() {
    return String(useShowTranslations());
  }
  expect(render(openGov, {}, <Probe />)).toBe("true");
  expect(render(democracy, {}, <Probe />)).toBe("false");
  settings.translations = undefined;
  expect(render(openGov, {}, <Probe />)).toBe("false");
});

it("preserves external and local user formats and address precedence", () => {
  const post = {
    author: { username: "Alice" },
    proposer: "proposer",
    finder: "finder",
    authors: ["first"],
  };
  expect(render(polkassemblyResource, post, <PostUser />)).toBe("PA Alice 236");
  expect(render(openGov, post, <PostUser />)).toBe("system Alice");
  expect(render(openGov, { ...post, author: null }, <PostUser />)).toBe(
    "proposer",
  );
  expect(
    render(openGov, { finder: "finder", authors: ["first"] }, <PostUser />),
  ).toBe("finder");
  expect(render(openGov, { authors: ["first"] }, <PostUser />)).toBe("first");
});

it.each([
  ["fellowship", FellowshipLayout, "Fellowship /fellowship/salary #0"],
  ["secretary", SecretaryLayout, "Secretary /secretary/salary #0"],
  ["ambassador", FellowshipLayout, ""],
])(
  "keeps the %s salary breadcrumb without a PostProvider",
  (name, Layout, expected) => {
    section = name;
    const html = renderToStaticMarkup(
      <PageProvider pageProperties={{ props: { id: "0" } }}>
        <Layout />
      </PageProvider>,
    );
    expect(html.replace(/<[^>]+>/g, "")).toBe(expected);
  },
);
