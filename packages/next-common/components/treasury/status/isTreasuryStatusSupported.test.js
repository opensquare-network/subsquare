import { describe, expect, it } from "vitest";
import Chains from "next-common/utils/consts/chains";
import isTreasuryStatusSupported from "./isTreasuryStatusSupported";

describe("isTreasuryStatusSupported", () => {
  it.each([Chains.polkadot, Chains.kusama])(
    "supports treasury status on %s",
    (chain) => {
      expect(isTreasuryStatusSupported(chain)).toBe(true);
    },
  );

  it.each([Chains.hydradx, Chains.acala, Chains.collectives, undefined])(
    "does not support treasury status on %s",
    (chain) => {
      expect(isTreasuryStatusSupported(chain)).toBe(false);
    },
  );
});
