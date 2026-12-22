import { expect, it, vi } from "vitest";
import polkadot from "next-common/utils/consts/settings/polkadot";
import getMultisigApiUrl, { getRelayChainMultisigApiUrl } from "./url";

vi.mock("next-common/utils/consts/settings/polkadot/icons", () => ({
  ProjectLogoPolkadotDark: null,
  ProjectLogoPolkadotLight: null,
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => polkadot,
}));

it("uses separate Asset Hub and relay Statescan endpoints for Polkadot history", () => {
  expect(getMultisigApiUrl("polkadot")).toBe(
    "https://ahp-gh-api.statescan.io/graphql",
  );
  expect(getRelayChainMultisigApiUrl("polkadot")).toBe(
    "https://do-gh-api.statescan.io/graphql",
  );
});
