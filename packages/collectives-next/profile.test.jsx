// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import nextApi from "next-common/services/nextApi";
import CollectivesProfile from "./components/profile";

const router = { push: vi.fn() };
let chain;
vi.mock("next/router", () => ({ useRouter: () => router }));
vi.mock("next-common/context/chain", () => ({ useChain: () => chain }));
vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ id: "alice" }),
}));
vi.mock("next-common/utils/mixedChainUtil", () => ({
  tryConvertToEvmAddress: (id) => id,
}));
vi.mock("next-common/utils/chain", () => ({
  isCollectivesChain: (chain) => chain === "collectives",
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({
    modules: {
      referenda: true,
      fellowship: true,
      treasury: true,
      democracy: true,
    },
  }),
}));
vi.mock("next-common/services/nextApi", () => ({
  default: { fetch: vi.fn() },
}));
vi.mock("next-common/components/profile", () => ({
  default: (props) => <Posted {...props} />,
}));
vi.mock("next-common/components/profile/posted/categories", () => ({
  default: () => null,
}));
vi.mock("next-common/components/styled/flex", () => ({ default: "div" }));
vi.mock("next-common/components/loading", () => ({ default: () => "Loading" }));
vi.mock("next-common/components/detail/common/detailUnavailable", () => ({
  default: () => "Unavailable",
}));
vi.mock("next-common/components/postList", () => ({
  default: () => "Generic",
}));

// Keep the real category definitions and chain filtering, without pulling in item formatters.
for (const path of [
  "gov2/list/normalizeReferendaListItem",
  "gov2/list/normalizeFellowshipReferendaListItem",
  "viewfuncs/treasury/normalizeProposalListItem",
  "viewfuncs/treasury/normalizeBountyListItem",
  "viewfuncs/treasury/normalizeTipListItem",
  "viewfuncs/democracy/normalizeReferendaListItem",
  "viewfuncs/democracy/normliazeExternalListItem",
  "viewfuncs/democracy/normalizeProposalListItem",
  "viewfuncs/collective/normalizeCouncilMotionListItem",
  "viewfuncs/collective/normalizeTechCommMotionListItem",
  "viewfuncs/discussion/normalizeDiscussionListItem",
  "viewfuncs/discussion/normalizePaListItem",
  "viewfuncs/alliance/allianceMotion",
  "viewfuncs/alliance/allianceAnnouncement",
]) {
  vi.doMock(`next-common/utils/${path}`, () => ({ default: vi.fn() }));
}

const routes = [
  ["referenda", "gov2/referendums", "referendaPostList"],
  ["fellowship", "fellowship/referendums", "fellowshipReferendaPostList"],
  ["treasury/bounties", "bounties", "treasyrybountiesPostList"],
  ["treasury/tips", "tips", "treasuryTipsPostList"],
  ["treasury/proposals", "treasury-proposals", "treasuryProposalsPostList"],
  ["democracy/referenda", "referendums", "democracyReferendaPostList"],
  [
    "democracy/proposals",
    "public-proposals",
    "democracyPublicProposalsPostList",
  ],
  [
    "democracy/externals",
    "external-proposals",
    "democracyExternalProposalsPostList",
  ],
  ["council/motions", "council-motions", "councilMotionsPostList"],
  ["techcomm/proposals", "techcomm-proposals", "techCommProposalsPostList"],
  ["discussions", "posts", "discussionPostList"],
  [
    "polkassembly/discussions",
    "polkassembly-discussions",
    "polkassemblyDiscussionPostList",
  ],
  ["comments", "comments", "commentList"],
  ["alliance/motions", "alliance/motions", "allianceMotionsPostList"],
  [
    "alliance/announcements",
    "alliance/announcements",
    "allianceAnnouncementsPostList",
  ],
];

const loaded = [];
beforeEach(() => {
  loaded.length = 0;
  for (const [route, , name] of routes) {
    const path = route.startsWith("alliance/")
      ? `./components/postList/${name}`
      : route === "comments"
      ? "next-common/components/commentList"
      : `next-common/components/postList/${name}`;
    vi.doMock(path, () => {
      loaded.push(name);
      return {
        default: ({ pagination }) => (
          <button onClick={(event) => pagination.onPageChange(event, 2)}>
            {name} {pagination.page}
          </button>
        ),
      };
    });
  }
});

const { default: Posted } = await import(
  "next-common/components/profile/posted"
);

let root, container;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  nextApi.fetch.mockImplementation(async (_, { page }) => ({
    result: { items: [], page, pageSize: 10, total: 12 },
  }));
});
afterEach(() => {
  act(() => root.unmount());
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

async function visit(route) {
  router.asPath = `/user/alice/posted/${route}?foo=bar#posts`;
  chain = route.startsWith("alliance/") ? "collectives" : "polkadot";
  await act(async () =>
    root.render(chain === "collectives" ? <CollectivesProfile /> : <Posted />),
  );
  await act(async () => vi.dynamicImportSettled());
}

it("loads only the selected list for each posted deep link, including both Alliance overrides", async () => {
  expect(loaded).toEqual([]);
  for (const [route, apiPath, name] of routes) {
    await visit(route);
    expect(loaded.splice(0)).toEqual([name]);
    expect(container.textContent).toBe(`${name} 1`);
    expect(nextApi.fetch.mock.lastCall[0]).toBe(`users/alice/${apiPath}`);
  }
  expect(router.push).not.toHaveBeenCalled();
});

it("resets pagination and discards a late page when switching between proposals groups", async () => {
  await visit("democracy/proposals");
  const late = Promise.withResolvers();
  nextApi.fetch.mockReturnValueOnce(late.promise);
  await act(async () => container.querySelector("button").click());
  const [, { page }, { signal }] = nextApi.fetch.mock.lastCall;
  expect(page).toBe(2);
  expect(container.textContent).toBe("Loading");
  await visit("treasury/proposals");
  expect(signal.aborted).toBe(true);
  expect(nextApi.fetch.mock.lastCall[1]).toEqual({ page: 1, pageSize: 10 });
  await act(async () => late.resolve({ result: { items: [], page: 2 } }));
  expect(container.textContent).toBe("treasuryProposalsPostList 1");
});
