import { describe, expect, it, vi } from "vitest";

import { getAddressVotingBalance } from "./getAddressVotingBalance";

describe("getAddressVotingBalance", () => {
  it("reads the free balance from the system account", async () => {
    const toJSON = vi.fn(() => ({ data: { free: "12345" } }));
    const account = vi.fn(async () => ({ toJSON }));
    const api = { query: { system: { account } } };

    await expect(getAddressVotingBalance(api, "15abc")).resolves.toBe("12345");
    expect(toJSON).toHaveBeenCalled();
    expect(account).toHaveBeenCalledWith("15abc");
  });
});
