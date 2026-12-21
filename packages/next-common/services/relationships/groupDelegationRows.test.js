import { expect, it } from "vitest";
import groupDelegationRows from "./groupDelegationRows";

it("keeps first-seen account and track order, replacing only the duplicate track", () => {
  const first = { account: "a", delegatee: "c", trackId: 3, votes: 1 };
  const other = { account: "a", delegatee: "b", trackId: 3 };
  const second = { account: "a", delegatee: "c", trackId: 0 };
  const updated = { ...first, votes: 2 };
  const rows = [first, other, second, updated];

  const outgoing = groupDelegationRows(rows, "delegatee");
  expect(outgoing.map(({ account }) => account)).toEqual(["c", "b"]);
  expect([...outgoing[0].tracks]).toEqual([
    [3, updated],
    [0, second],
  ]);
  expect([...outgoing[1].tracks]).toEqual([[3, other]]);
});

it("keeps different delegators on the same track separate", () => {
  const a = { account: "a", delegatee: "c", trackId: 0 };
  const b = { account: "b", delegatee: "c", trackId: 0 };
  expect(groupDelegationRows([a, b], "account")).toEqual([
    { account: "a", tracks: new Map([[0, a]]) },
    { account: "b", tracks: new Map([[0, b]]) },
  ]);
});
