// @vitest-environment jsdom
import { act } from "react-dom/test-utils";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { useContextApi } from "next-common/context/api";
import PageProvider from "next-common/context/page";
import ReferendaTrack from "../../detail/common/openGov/track";
import Gov2TrackTag from "../../gov2/trackTag";
import PostItemTrack from "../../postList/common/postItemTrack";
import ReferendaPanel from "./referendaTrackPanel";
import FellowshipPanel from "./fellowshipTrackPanel";
import AmbassadorPanel from "./ambassadorTrackPanel";
import InfluenceTrackTag from "../dv/influence/trackTag";
import { getTrackColumn } from "../../overview/recentProposals/columns";

vi.mock("next-common/context/post", () => ({
  useOnchainData: () => ({ trackInfo: { id: 0, name: "root" } }),
  usePostResource: () => ({
    capabilities: { getTrackPath: (id) => `/from-resource/${id}` },
  }),
}));
vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "collectives",
  useChainSettings: () => ({ decimals: 10, symbol: "DOT" }),
}));
vi.mock("next-common/components/link", () => ({
  default: ({ href, children }) => <a href={href}>{children}</a>,
}));
vi.mock("../../styled/flex", () => ({}));
vi.mock("../../postList/postTitle", () => ({}));
vi.mock("../../postList/treasuryAllSpends", () => ({}));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/utils/consts/settings", () => ({}));
vi.mock("next-common/utils/viewfuncs/formatTimeAgo", () => ({}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ content, children }) => <span title={content}>{children}</span>,
}));
vi.mock("../../postList/styled", () => ({ MobileHiddenInfo: "span" }));
vi.mock("next-common/components/styled/linkInfo", () => ({ default: "span" }));
vi.mock("next-common/components/styled/containers/accordionCard", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/hooks/useIsMobileDevice", () => ({
  useIsMobileDevice: () => false,
}));
vi.mock("@radix-ui/react-hover-card", () => {
  const wrap = ({ children }) => children;
  return { Root: wrap, Trigger: wrap, Portal: wrap, Content: wrap };
});
vi.mock("next-common/utils", () => ({
  cn: () => "",
  estimateBlocksTime: () => "1 s",
  toPrecision: (amount, decimals) => Number(amount) / 10 ** decimals,
}));
vi.mock("react-redux", () => ({ useSelector: () => 6000 }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));
vi.mock("next-common/components/summary/styled", () => ({
  SummaryGreyText: "span",
}));
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value, symbol }) => <span>{`${value} ${symbol}`}</span>,
}));
vi.mock("@osn/icons/subsquare", () => ({
  TrackTreasury: "i",
  TrackGovernance: "i",
  TrackSystem: "i",
  TrackFellowship: "i",
  TrackOthers: "i",
  TrackRetention: "i",
  TrackPromotion: "i",
  TrackFastPromotion: "i",
}));

const tracks = [{ id: 0, name: "fellows", activeCount: 2 }];
const details = (description) => [
  { ...tracks[0], description, maxDeciding: 4 },
];
const props = {
  tracks,
  fellowshipTracks: tracks,
  ambassadorTracks: tracks,
  tracksDetail: details("OpenGov description"),
  fellowshipTracksDetail: details("Fellowship description"),
  ambassadorTracksDetail: details("Ambassador description"),
};

it.each([
  ["/referenda/tracks/0", ReferendaPanel, props.tracksDetail],
  ["/fellowship/tracks/0", FellowshipPanel, props.fellowshipTracksDetail],
  ["/ambassador/tracks/0", AmbassadorPanel, props.ambassadorTracksDetail],
])(
  "renders links to %s and explicit hover details without a page provider",
  (href, Panel, trackDetails) => {
    const { description } = trackDetails[0];
    const html = renderToString(
      <>
        <Panel tracks={tracks} trackDetails={trackDetails} />
        <PostItemTrack
          data={{ track: 0, trackName: "fellows" }}
          href={href}
          description={description}
        />
      </>,
    );
    expect(html.split(`href="${href}"`)).toHaveLength(3);
    expect(html).toContain(`title="${description}"`);
    expect(html).toContain(`>${description}</p>`);
    expect(html).not.toContain("Submission Deposit");
  },
);

it("groups all three Kill Switch tracks and keeps unknown Fellowship tracks visible", () => {
  const items = [
    { id: 41, name: "kill_switch_bots", description: "Pause for up to 1 hour" },
    { id: 42, name: "kill_switch_responders" },
    { id: 43, name: "kill_switch_confirm" },
    { id: 44, name: "future_track" },
  ];

  const container = document.createElement("div");
  container.innerHTML = renderToString(
    <FellowshipPanel tracks={items} trackDetails={items} />,
  );

  const groups = [...container.querySelectorAll("ul")].map((list) => [
    list.previousElementSibling.textContent,
    [...list.querySelectorAll("a")].map((link) => link.getAttribute("href")),
  ]);
  expect(groups).toEqual([
    ["Kill Switch", [41, 42, 43].map((id) => `/fellowship/tracks/${id}`)],
    ["Others", ["/fellowship/tracks/44"]],
  ]);
  expect(container.textContent).toContain(items[0].description);
});

it("shows the chain submission deposit before each track's decision deposit", () => {
  useContextApi.mockReturnValueOnce({
    consts: {
      referenda: { submissionDeposit: { toString: () => "12500000000" } },
    },
  });
  const items = [
    { id: 0, name: "root", decisionDeposit: "100000000000" },
    { id: 1, name: "whitelisted_caller", decisionDeposit: "20000000000" },
  ];

  const container = document.createElement("div");
  container.innerHTML = renderToString(
    <ReferendaPanel tracks={items} trackDetails={items} />,
  );

  const rows = [...container.querySelectorAll("span")]
    .filter((node) => node.textContent.endsWith(" Deposit"))
    .map((node) => [node.textContent, node.nextElementSibling.textContent]);

  expect(rows).toEqual([
    ["Submission Deposit", "1.25 DOT"],
    ["Decision Deposit", "10 DOT"],
    ["Submission Deposit", "1.25 DOT"],
    ["Decision Deposit", "2 DOT"],
  ]);
});

it("distinguishes a zero submission deposit from an unavailable runtime", () => {
  const panel = (
    <ReferendaPanel tracks={tracks} trackDetails={props.tracksDetail} />
  );
  expect(renderToString(panel)).not.toContain("Submission Deposit");

  useContextApi.mockReturnValueOnce({
    consts: { referenda: { submissionDeposit: 0 } },
  });
  const html = renderToString(panel);
  expect(html).toContain("Submission Deposit");
  expect(html).toContain("0 DOT");
});

it.each(["profile", "overview", "detail"])(
  "shows a bare tag on %s without a supplied description",
  (type) => {
    const html = renderToString(
      <PageProvider pageProperties={{ type, props }}>
        <Gov2TrackTag name="root" id={0} />
      </PageProvider>,
    );
    expect(html).toContain(">Root</span>");
    expect(html).not.toContain("title=");
  },
);

it("keeps track zero links without inferred tooltips in overview and DV", () => {
  const column = getTrackColumn({ hrefPrefix: "/fellowship/tracks" });
  const page = { ...props, tracks: [{ id: 0, name: "root" }] };
  const html = renderToString(
    <PageProvider pageProperties={{ props: page }}>
      {column.cellRender({ track: 0, trackName: "fellows" })}
      <InfluenceTrackTag id={0} />
    </PageProvider>,
  );
  expect(html).toContain("/fellowship/tracks/0");
  expect(html).toContain(">Fellows</span>");
  expect(html).toContain("/referenda/tracks/0");
  expect(html).toContain(">Root</span>");
  expect(html).not.toContain("title=");
});

it("never borrows a description from another list with the same id", () => {
  const html = renderToString(
    <PageProvider pageProperties={{ props }}>
      <Gov2TrackTag id={0} name="root" />
      <Gov2TrackTag id={0} name="fellows" description="Explicit" />
    </PageProvider>,
  );
  expect(html).not.toContain("OpenGov description");
  expect(html).toContain("Explicit");
});

it("hydrates explicit descriptions without a page provider", async () => {
  const view = (
    <>
      <Gov2TrackTag name="root" description="Root description" />
      <Gov2TrackTag name="root" />
    </>
  );
  const container = document.createElement("div");
  container.innerHTML = renderToString(view);
  expect(container.querySelectorAll("[title]")).toHaveLength(1);
  const onRecoverableError = vi.fn();
  let root;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  try {
    await act(async () => {
      root = hydrateRoot(container, view, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.querySelector("[title]").title).toBe("Root description");
  } finally {
    act(() => root?.unmount());
    vi.unstubAllGlobals();
  }
});

it("uses the detail resource link and only the provided track details", () => {
  const html = renderToString(
    <ReferendaTrack trackDetails={props.tracksDetail} />,
  );
  expect(html).toContain("/from-resource/0");
  expect(html).toContain("OpenGov description");
  expect(renderToString(<ReferendaTrack />)).not.toContain("title=");
});
