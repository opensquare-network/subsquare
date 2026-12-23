import { expect, it } from "vitest";
import Chains from "../consts/chains";
import {
  getParachainChain,
  getParachainChains,
  getParachainName,
} from "./parachains";

it("falls back to the ID for a retired parachain without offering a site link", () => {
  expect(getParachainChain("polkadot", 2032)).toBeNull();
  expect(getParachainName("polkadot", "2032")).toBe("Parachain #2032");
  expect(getParachainChains(Chains.polkadotCoretime)).not.toHaveProperty(
    "2032",
  );
});

it("keeps active parachain names and links scoped to their relay", () => {
  expect(getParachainName("polkadot", 2034)).toBe("Hydration");
  expect(getParachainChain("polkadot", "2034")).toBe(Chains.hydradx);
  expect(getParachainChain("kusama", 2034)).toBeNull();
  expect(getParachainChains(Chains.polkadotCoretime)[2030]).toBe(
    Chains.bifrostPolkadot,
  );
});
