import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import useChainApi from "next-common/hooks/chain/useChainApi";
import Chains from "next-common/utils/consts/chains";
import { useTeleportApis } from "./crossChainApi";

vi.mock("next-common/hooks/chain/useChainApi", () => ({ default: vi.fn() }));
vi.mock("next-common/utils/consts/settings", () => ({ default: vi.fn() }));

function renderApis(sourceChain, destinationChain) {
  let apis;
  function Probe() {
    apis = useTeleportApis(sourceChain, destinationChain);
    return null;
  }
  renderToStaticMarkup(<Probe />);
  return apis;
}

beforeEach(() => {
  useChainApi.mockReset();
});

it.each([
  [Chains.polkadotAssetHub, Chains.polkadot],
  [Chains.polkadot, Chains.polkadotPeople],
  [Chains.polkadotPeople, Chains.polkadotCoretime],
  [Chains.polkadotAssetHub, Chains.collectives],
  [Chains.collectives, Chains.polkadotAssetHub],
  [Chains.kusamaCoretime, Chains.kusamaPeople],
])("requests only the selected APIs for %s to %s", (source, destination) => {
  const sourceApi = {};
  const destinationApi = {};
  useChainApi
    .mockReturnValueOnce(sourceApi)
    .mockReturnValueOnce(destinationApi);

  const apis = renderApis(source, destination);

  expect(useChainApi.mock.calls).toEqual([[source], [destination]]);
  expect(apis.sourceApi).toBe(sourceApi);
  expect(apis.destinationApi).toBe(destinationApi);
});

it("keeps a pending API null without falling back to another chain", () => {
  const sourceApi = {};
  useChainApi.mockReturnValueOnce(sourceApi).mockReturnValueOnce(null);

  const apis = renderApis(Chains.paseoPeople, Chains.paseoAssetHub);

  expect(useChainApi).toHaveBeenCalledTimes(2);
  expect(apis.sourceApi).toBe(sourceApi);
  expect(apis.destinationApi).toBeNull();
});
