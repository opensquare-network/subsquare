// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TreasuryProvider } from "next-common/context/treasury";
import useToBeAwarded from "./useToBeAwarded";
import useToBeAwardedWithPapi from "./useToBeAwardedWithPapi";

let api, enabled, root, renders;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => ({ api, checkPallet }),
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ modules: { treasury: { approvals: enabled } } }),
}));

function checkPallet(name, field) {
  return !!api?.query[name]?.[field];
}

function storage(approved, rows) {
  const approvals = vi.fn(async () => approved);
  const entries = vi.fn(async () => rows);
  return {
    approvals,
    entries,
    legacy: {
      approvals: async () => {
        const ids = await approvals();
        return { toJSON: () => ids };
      },
      proposals: {
        entries: async () =>
          (await entries()).map(([id, amount]) => [
            { args: [{ toNumber: () => id }] },
            {
              isNone: amount == null,
              value: { value: { toBigInt: () => amount } },
            },
          ]),
      },
    },
    papi: {
      Approvals: { getValue: approvals },
      Proposals: {
        getEntries: async () =>
          (await entries()).map(([id, amount]) => ({
            keyArgs: [id],
            value: amount == null ? undefined : { value: amount },
          })),
      },
    },
  };
}

function connection(standard, community = standard) {
  return {
    query: {
      treasury: standard.legacy,
      Treasury: standard.papi,
      communityTreasury: community.legacy,
      CommunityTreasury: community.papi,
    },
  };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  enabled = true;
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

for (const useAmount of [useToBeAwarded, useToBeAwardedWithPapi]) {
  describe(useAmount.name, () => {
    function Probe() {
      renders.push(useAmount());
      return null;
    }
    async function render(pallet = "treasury") {
      renders = [];
      await act(async () =>
        root.render(
          <TreasuryProvider pallet={pallet}>
            <Probe />
          </TreasuryProvider>,
        ),
      );
      return renders.at(-1);
    }

    it("sums approved proposals exactly once, including ID zero and amounts above 2^53", async () => {
      const data = storage(
        [0, 2, 2, 3, 4],
        [
          [0, 7n],
          [1, 9n],
          [2, 90071992547409930000n],
          [3, null],
        ],
      );
      api = connection(data);
      expect(await render()).toBe(90071992547409930007n);
      await render();
      expect(data.approvals).toHaveBeenCalledOnce();
      expect(data.entries).toHaveBeenCalledOnce();
    });

    it("skips disabled or missing storage and distinguishes empty approvals from pending", async () => {
      api = null;
      expect(await render()).toBeUndefined();
      const data = storage([], [[1, 2n]]);
      api = connection(data);
      enabled = false;
      expect(await render()).toBe(0n);
      enabled = true;
      api = connection({
        legacy: { approvals: data.legacy.approvals },
        papi: { Approvals: data.papi.Approvals },
      });
      expect(await render()).toBe(0n);
      expect(data.approvals).not.toHaveBeenCalled();
      expect(data.entries).not.toHaveBeenCalled();
      api = connection(data);
      expect(await render()).toBe(0n);
    });

    it("hides the previous amount immediately and discards stale requests across A to B to A", async () => {
      const late = Promise.withResolvers();
      const first = storage([1], [[1, 20n]]);
      const second = storage([1], []);
      second.entries.mockReturnValueOnce(late.promise);
      api = connection(first, second);
      expect(await render()).toBe(20n);
      expect(await render("communityTreasury")).toBeUndefined();
      first.entries.mockResolvedValueOnce([[1, 33n]]);
      expect(await render()).toBe(33n);
      await act(async () => late.resolve([[1, 99n]]));
      expect(renders.at(-1)).toBe(33n);
      api = null;
      expect(await render()).toBeUndefined();
    });

    it("ignores a late success from a disconnected client", async () => {
      const late = Promise.withResolvers();
      const data = storage([], [[0, 41n]]);
      data.approvals.mockReturnValueOnce(late.promise);
      api = connection(data);
      await render();
      api = connection(storage([0], [[0, 8n]]));
      expect(await render()).toBe(8n);
      await act(async () => late.resolve([0]));
      expect(renders.at(-1)).toBe(8n);
    });

    it.each(["approvals", "entries"])(
      "settles a failed %s read and recovers with a real zero",
      async (field) => {
        const data = storage([0], [[0, 0n]]);
        data[field].mockRejectedValueOnce(new Error("offline"));
        api = connection(data);
        expect(await render()).toBeNull();
        api = connection(data);
        expect(await render()).toBe(0n);
        expect(renders[0]).toBeUndefined();
      },
    );
  });
}
