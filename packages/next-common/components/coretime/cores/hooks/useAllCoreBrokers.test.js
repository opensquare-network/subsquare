import { describe, expect, it, vi } from "vitest";
import {
  CoreTimeTypes,
  formatWorkplan,
  getCoreTimeType,
} from "./useAllCoreBrokers";

vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));
vi.mock("next-common/context/coretime/sale/provider", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/hooks/common/useSubStorage", () => ({ default: vi.fn() }));

const codec = (value) => ({ toNumber: vi.fn(() => value) });
const some = (...items) => ({ isSome: true, unwrap: () => items });
const task = (id) => ({ assignment: { isTask: true, asTask: codec(id) } });

describe("formatWorkplan", () => {
  it("decodes each key once and preserves entry and schedule order", () => {
    const timeslice = codec(200);
    const core = codec(7);
    const key = { args: [[timeslice, core]] };
    const schedule = some(
      task(42),
      { assignment: { isPool: true } },
      task(17),
      { assignment: { isIdle: true } },
    );
    const plans = formatWorkplan([
      [key, schedule],
      [{ args: [[codec(100), codec(3)]] }, some(task(23))],
    ]);

    const shared = { isWorkplan: true, timeslice: 200, coreIndex: 7 };
    expect(plans).toStrictEqual([
      { ...shared, isTask: true, taskId: 42 },
      { ...shared, isPool: true },
      { ...shared, isTask: true, taskId: 17 },
      { ...shared, isIdle: true },
      {
        isWorkplan: true,
        timeslice: 100,
        coreIndex: 3,
        isTask: true,
        taskId: 23,
      },
    ]);
    expect(timeslice.toNumber).toHaveBeenCalledTimes(1);
    expect(core.toNumber).toHaveBeenCalledTimes(1);
    expect(
      plans.map((plan) => getCoreTimeType(plan, { 42: {} }, { 17: {} })),
    ).toEqual([
      CoreTimeTypes.Reservation,
      CoreTimeTypes.OnDemand,
      CoreTimeTypes.Lease,
      CoreTimeTypes.BulkCoretime,
      CoreTimeTypes.BulkCoretime,
    ]);
  });

  it("keeps a single masked task with zero-valued key fields", () => {
    const item = task(12);
    item.assignment.mask = { toHex: () => "0xff" };
    expect(
      formatWorkplan([[{ args: [[codec(0), codec(0)]] }, some(item)]]),
    ).toStrictEqual([
      {
        isWorkplan: true,
        timeslice: 0,
        coreIndex: 0,
        isTask: true,
        taskId: 12,
        mask: "0xff",
      },
    ]);
  });

  it("omits None and empty schedules without leaving null rows", () => {
    const key = { args: [[codec(100), codec(2)]] };
    expect(
      formatWorkplan([
        [key, { isSome: false }],
        [key, some()],
        [key, undefined],
      ]),
    ).toEqual([]);
  });

  it("skips invalid keys without losing valid entries that follow", () => {
    const schedule = some(task(9));
    const plans = formatWorkplan([
      [undefined, schedule],
      [{}, schedule],
      [{ args: [[codec(100)]] }, schedule],
      [{ args: [[{}, codec(1)]] }, schedule],
      [{ args: [[codec(100), codec(NaN)]] }, schedule],
      [{ args: [[codec(100), codec(1)]] }, schedule],
    ]);
    expect(plans).toStrictEqual([
      {
        isWorkplan: true,
        timeslice: 100,
        coreIndex: 1,
        isTask: true,
        taskId: 9,
      },
    ]);
  });
});
