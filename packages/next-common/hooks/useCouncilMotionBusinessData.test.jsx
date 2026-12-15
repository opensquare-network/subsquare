import { it, expect, vi } from "vitest";
import { usePostOnChainData } from "next-common/context/post";
import { useCouncilMotionBusinessData } from "./useCouncilMotionBusinessData";

vi.mock("next-common/context/post", () => ({ usePostOnChainData: vi.fn() }));
vi.mock("next-common/hooks/motion/useMotionCapabilities", () => ({
  default: () => ({
    getTreasuryProposalLink: (i) => `/treasury/proposals/${i}`,
  }),
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/components/styled/flex", () => ({ default: "div" }));
vi.mock("next-common/components/user/addressUser", () => ({ default: "span" }));
vi.mock("next-common/components/values/symbolBalance", () => ({
  default: "span",
}));
vi.mock("next-common/components/copyable", () => ({ default: "span" }));
vi.mock("next-common/components/proposal", () => ({ default: "div" }));
vi.mock("next-common/context/call/raw", () => ({ default: "div" }));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  MigrationConditionalApiProvider: "div",
}));
vi.mock("next-common/hooks/preimages/useBlockPreimage", () => ({
  default: vi.fn(),
}));

it("places each external call with its own proposal and historical block", () => {
  const externalProposals = [0, 1].map((blockHeight) => ({
    indexer: { blockHeight },
    proposalHash: "0xab",
    preImage: { hash: "0xab", call: {} },
  }));
  usePostOnChainData.mockReturnValue({
    treasuryProposals: [{ proposalIndex: 0 }],
    externalProposals,
  });
  const [treasury, first, second] = useCouncilMotionBusinessData();
  expect(treasury).toHaveLength(4);
  for (const [i, rows] of [first, second].entries()) {
    expect(rows[0][1].props.href).toBe(`/democracy/externals/${i}_0xab`);
    const provider = rows.at(-1)[0];
    expect(provider.props.indexer.blockHeight).toBe(i);
    expect(provider.props.children.props.preimage).toBe(
      externalProposals[i].preImage,
    );
  }
});
it("renders a bounty even when no treasury proposal array was returned", () => {
  usePostOnChainData.mockReturnValue({
    treasuryBounties: [{ bountyIndex: 0 }],
  });
  expect(useCouncilMotionBusinessData()[0][0][1].props.href).toBe(
    "/treasury/bounties/0",
  );
});
