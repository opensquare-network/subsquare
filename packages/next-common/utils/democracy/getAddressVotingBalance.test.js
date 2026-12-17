import { describe, expect, it, vi } from "vitest";

vi.mock("../chain", () => ({
  isKintsugiChain: (chain) => ["kintsugi", "interlay"].includes(chain),
}));

vi.mock("./kintsugi/escrow/votingBalance", () => ({
  getAddressVotingBalance: vi.fn(async () => "kintsugi-balance"),
}));

import { getAddressVotingBalance } from "./getAddressVotingBalance";

describe("getAddressVotingBalance", () => {
  it("reads the system account balance on regular chains", async () => {
    const toJSON = vi.fn(() => ({ data: { free: "12345" } }));
    const account = vi.fn(async () => ({ toJSON }));
    const api = { query: { system: { account } } };

    await expect(
      getAddressVotingBalance("polkadot", api, "15abc"),
    ).resolves.toBe("12345");
    expect(toJSON).toHaveBeenCalled();
    expect(account).toHaveBeenCalledWith("15abc");
  });

  it("loads the escrow balance on kintsugi chains", async () => {
    await expect(
      getAddressVotingBalance("kintsugi", {}, "15abc"),
    ).resolves.toBe("kintsugi-balance");
  });
});
