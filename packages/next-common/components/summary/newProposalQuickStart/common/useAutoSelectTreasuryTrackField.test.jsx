// @vitest-environment jsdom
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import bifrostTracks from "next-common/utils/consts/settings/bifrostPolkadotTracks";
import useAutoSelectTreasuryTrackField, {
  AutoSelectTreasuryTrackErrors,
} from "./useAutoSelectTreasuryTrackField";

let chain, treasuryTracks, treasuryProposalTracks;
let root, container, field, selectTrack;

vi.mock("next-common/context/referendumProposal", () => ({
  useReferendumProposal: () => ({
    treasuryTracks,
    trackDetails: treasuryTracks?.map(({ id }) => ({
      id,
      origins: id === 0 ? { system: "Root" } : { Origins: "TreasurySpend" },
    })),
  }),
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => chain,
  useChainSettings: () => ({ treasuryProposalTracks }),
}));
vi.mock("next-common/utils/consts/settings", () => ({}));
vi.mock("next-common/components/popup/fields/commonDetailedTrack", () => ({
  default: ({ setTrackId }) => {
    selectTrack = setTrackId;
    return null;
  },
}));
vi.mock("next-common/components/summary/styled/errorInfoPanel", () => ({
  default: ({ children }) => children,
}));

function Probe({ amount, defaultValue }) {
  field = useAutoSelectTreasuryTrackField(amount, defaultValue);
  return field.component;
}

function render(amount, defaultValue) {
  act(() => root.render(<Probe amount={amount} defaultValue={defaultValue} />));
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  chain = "polkadot";
  treasuryTracks = [{ id: 5 }, { id: 0 }];
  treasuryProposalTracks = [
    { id: 5, max: 100 },
    { id: 0, max: 200 },
  ];
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("follows defaults including zero until a track is selected", () => {
  render("", 0);
  expect(field.value).toBe(0);
  render("", null);
  expect(field.value).toBe(5);
  render("", 0);
  expect(field.value).toBe(0);
});

it.each([undefined, []])(
  "handles treasuryTracks of %j arriving late",
  (tracks) => {
    treasuryTracks = tracks;
    render("");
    expect(field.value).toBeUndefined();
    treasuryTracks = [{ id: 0 }];
    render("");
    expect(field.value).toBe(0);
  },
);

it("keeps a manual selection across default changes until the amount changes", () => {
  render("100", 0);
  expect(field.value).toBe(5);
  act(() => selectTrack(0));
  render("100", 5);
  expect(field.value).toBe(0);
  render("99", 5);
  expect(field.value).toBe(5);
});

it("gives amount selection priority over a simultaneous default change", () => {
  render("100", 0);
  expect(field.value).toBe(5);
  render("101", 5);
  expect(field.value).toBe(0);
});

it("keeps an automatically selected zero when only the default changes", () => {
  render("101", 0);
  render("101", 5);
  expect(field.value).toBe(0);
});

it("selects Bifrost Treasury at its limit and Root above it, then clears the warning on empty input", () => {
  chain = "bifrost-polkadot";
  treasuryTracks = [{ id: 0 }, { id: 13 }];
  treasuryProposalTracks = bifrostTracks;
  render("100000");
  expect(field.value).toBe(13);
  expect(field.error).toBeNull();
  expect(container.textContent).toBe("");

  render("100000.000000000001");
  expect(field.value).toBe(0);
  expect(container.textContent).toBe("");
  act(() => selectTrack(13));
  expect(container.textContent).toContain("exceeds the selected track");

  render("");
  expect(field.value).toBe(13);
  expect(field.error).toBeNull();
  expect(container.textContent).toBe("");
});

it.each([0, 100])("checks Bifrost track zero with maximum %i", (max) => {
  chain = "bifrost";
  treasuryProposalTracks = [{ id: 0, max }];
  render(String(max));
  expect(field.value).toBe(0);
  expect(field.error).toBeNull();
  expect(container.textContent).toBe("");
  render(`${max}.01`);
  expect(field.error).toBe(AutoSelectTreasuryTrackErrors.OverMax);
  expect(container.textContent).toContain("exceeds the selected track");
});
