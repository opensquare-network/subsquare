import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import LargeDataPlaceHolder from "./largeDataPlaceHolder";

let integrations;
vi.mock("../../context/chain", () => ({
  useChain: () => "vara",
  useChainSettings: () => ({ integrations }),
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: (chain) => ({ integrations: { varaExplorer: chain === "vara" } }),
}));
vi.mock("../externalLink", () => ({ default: ({ href }) => href }));

function render(props) {
  return renderToStaticMarkup(<LargeDataPlaceHolder {...props} />);
}

it.each([0, 42])("links referendum %i to Vara Explorer first", (index) => {
  integrations = { varaExplorer: true, subscan: {} };
  expect(render({ referendumIndex: index })).toBe(
    `https://explorer.vara.network/referenda/${index}`,
  );
});

it("does not treat motion or proposal indices as referendum indices", () => {
  integrations = { varaExplorer: true };
  expect(render({ motionIndex: 0 })).toBe("");
  expect(render({ proposalIndex: 5, referendumIndex: null })).toBe("");
});

it("keeps the configured Subscan domain when Vara Explorer is disabled", () => {
  integrations = { subscan: { domain: "example" } };
  expect(render({ referendumIndex: 0 })).toBe(
    "https://example.subscan.io/referenda/0",
  );
  integrations = {};
  expect(render({ referendumIndex: 0 })).toBe("");
});
