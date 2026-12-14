import { describe, expect, it } from "vitest";
import normalizeReferendum from "../gov2/list/normalizeReferendaListItem";
import normalizeFellowship from "../gov2/list/normalizeFellowshipReferendaListItem";
import normalizeAmbassador from "../gov2/list/normalizeAmbassadorReferendaListItem";
import normalizeProposal from "../viewfuncs/treasury/normalizeProposalListItem";
import normalizeCommunityProposal from "../viewfuncs/treasury/normalizeCommunityTreasuryProposalListItem";
import normalizeSpend, {
  normalizeFellowshipTreasurySpendListItem,
} from "../viewfuncs/treasury/normalizeTreasurySpendListItem";

describe("post list titles", () => {
  it.each([
    ["OpenGov", normalizeReferendum],
    ["Fellowship", normalizeFellowship],
    ["Ambassador", normalizeAmbassador],
  ])(
    "%s falls back to the track and referendum index for an array title",
    (_, normalize) => {
      const item = {
        title: ["legacy"],
        referendumIndex: 0,
        onchainData: { trackInfo: { name: "small_tipper" } },
      };
      expect(normalize(item).title).toBe("[Small Tipper] Referendum #0");
    },
  );

  it.each([
    ["Treasury", normalizeProposal],
    ["Community Treasury", normalizeCommunityProposal],
  ])(
    "%s preserves both proposal title fallbacks for an object title",
    (_, normalize) => {
      const item = { title: { text: "legacy" }, proposalIndex: 0 };
      expect(normalize("astar", item).title).toBe(
        "Untitled - treasury proposal #0",
      );
      const onchainData = { track: { name: "root" }, gov2Referendum: 5 };
      expect(normalize("astar", { ...item, onchainData }).title).toBe(
        "[Root] Referendum #5",
      );
    },
  );

  it.each([
    ["Treasury", normalizeSpend],
    ["Fellowship Treasury", normalizeFellowshipTreasurySpendListItem],
  ])(
    "%s trims valid titles and uses the spend index for invalid titles",
    (_, normalize) => {
      const titleFor = (title) =>
        normalize("polkadot", { title, index: 0 }).title;
      expect(titleFor("  Grant  ")).toBe("Grant");
      expect(titleFor(["legacy"])).toBe("Treasury spend 0");
    },
  );
});
