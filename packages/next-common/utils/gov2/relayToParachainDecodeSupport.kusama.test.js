import { describe, expect, it, vi } from "vitest";

vi.mock(
  "next-common/components/paraChainTeleportPopup/teleportFromRelayChainToParaChain",
  () => ({
    AssetHubParaId: 1000,
    CollectivesParaId: 1001,
  }),
);

vi.mock("../chain", () => ({
  isKusamaChain: (chain) => chain === "kusama",
  isPolkadotChain: (chain) => chain === "polkadot",
}));

vi.mock("../constants", () => ({ CHAIN: "kusama" }));

import Chainspolyfill from "../consts/settingsPolyfill/chainsPolyfill";
import { getParachain } from "./relayToParachainDecodeSupport";

describe("getParachain on Kusama", () => {
  it("maps para 1001 to Encointer instead of Collectives", () => {
    expect(getParachain(1001)).toBe(Chainspolyfill.kusamaEncointer);
  });
});
