import { useCallback, useMemo, useReducer } from "react";
import { useContextApi } from "next-common/context/api";
import useCoretimeSale from "next-common/context/coretime/sale/provider";
import useSubStorage from "next-common/hooks/common/useSubStorage";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";

export const CoreTimeTypes = {
  BulkCoretime: "Bulk Coretime",
  Reservation: "Reservation",
  OnDemand: "On Demand",
  Lease: "Lease",
};

const emptyEntries = { workplans: [], workloads: [] };

function formatBrokerEntries([workplans, workloads]) {
  if (!Array.isArray(workplans) || !Array.isArray(workloads)) {
    throw new Error("Invalid broker entries");
  }
  return {
    workplans: formatWorkplan(workplans),
    workloads: formatWorkload(workloads),
  };
}

export default function useAllCoreBrokers() {
  const { result: leases, loading: isLeasesLoading } = useSubStorage(
    "broker",
    "leases",
  );
  const { result: reservations, loading: isReservationsLoading } =
    useSubStorage("broker", "reservations");

  const contextApi = useContextApi();
  const regionBegin = useCoretimeSale()?.info?.regionBegin;
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  // Rollover and retry each need a fresh read of the same storage keys.
  const request = useMemo(
    () => ({ api: contextApi, regionBegin, attempt }),
    [contextApi, regionBegin, attempt],
  );
  const load = useCallback(
    () =>
      Promise.all(
        ["workplan", "workload"].map(async (name) =>
          request.api.query.broker[name].entries(),
        ),
      ),
    [request],
  );
  const result = useAsyncQuery(contextApi ? load : null, formatBrokerEntries);
  const { workloads, workplans } = result?.value ?? emptyEntries;

  const cores = useMemo(() => {
    const reservationMap = buildTaskMap(reservations);
    const leaseMap = buildTaskMap(leases);

    return workloads.map((workload) => ({
      ...workload,
      lease: leaseMap[workload.taskId] ?? null,
      occupancyType: getCoreTimeType(workload, reservationMap, leaseMap),
      workplans: workplans
        .filter((w) => w.coreIndex === workload.coreIndex)
        .map((w) => ({
          ...w,
          lease: leaseMap[w.taskId] ?? null,
          occupancyType: getCoreTimeType(w, reservationMap, leaseMap),
        })),
    }));
  }, [workloads, leases, reservations, workplans]);

  return {
    cores,
    workloads,
    loading:
      !result || (!result.failed && (isLeasesLoading || isReservationsLoading)),
    failed: result?.failed ?? false,
    error: result?.error ?? null,
    retry,
  };
}

function formatWorkload(workloads = []) {
  return workloads.map(([key, value]) => {
    const coreIndex = key.args[0].toNumber();
    const assignment = value?.[0]?.assignment;

    const data = {
      coreIndex,
      isPool: assignment?.isPool,
      isTask: assignment?.isTask,
      isIdle: assignment?.isIdle,
    };

    if (assignment?.isTask) {
      data.taskId = assignment?.asTask?.toNumber();
    }

    return data;
  });
}

export function formatWorkplan(entries = []) {
  return entries.flatMap(([key, value]) => {
    if (!value || !value.isSome) {
      return null;
    }

    const scheduleItems = value.unwrap();

    if (!scheduleItems || scheduleItems.length === 0) {
      return null;
    }

    return scheduleItems.map((scheduleItem, index) => {
      const args = key.args?.[index];
      if (!args || args.length < 2) {
        return null;
      }

      const timeslice = args[0]?.toNumber();
      const core = args[1]?.toNumber();

      if (timeslice === undefined || core === undefined) {
        return null;
      }

      const assignment = scheduleItem?.assignment;

      const info = {};

      if (assignment?.isTask) {
        info.isTask = true;
        info.taskId = assignment?.asTask?.toNumber?.();
      } else if (assignment?.isPool) {
        info.isPool = true;
      } else {
        info.isIdle = true;
      }

      if (assignment?.mask) {
        info.mask = assignment.mask.toHex();
      }

      return {
        isWorkplan: true,
        coreIndex: core,
        timeslice,
        ...info,
      };
    });
  });
}

function buildTaskMap(data) {
  if (!data || data.isEmpty) {
    return {};
  }
  const map = data.reduce((acc, item) => {
    if (Array.isArray(item)) {
      const assignment = item?.[0].assignment;
      const taskId = assignment?.isTask
        ? assignment?.asTask?.toNumber()
        : undefined;
      acc[taskId] = assignment;
    } else {
      const data = item.toJSON();
      const taskId = data.task;
      acc[taskId] = data;
    }
    return acc;
  }, {});
  return map;
}

export function getCoreTimeType(workload, reservationMap, leaseMap) {
  if (workload.isIdle) {
    return CoreTimeTypes.BulkCoretime;
  } else if (workload.isPool) {
    return CoreTimeTypes.OnDemand;
  }

  let reservation = null;
  let lease = null;

  if (workload.taskId) {
    reservation = reservationMap?.[workload.taskId];
    lease = leaseMap?.[workload.taskId];
  }

  if (reservation) {
    return CoreTimeTypes.Reservation;
  } else if (lease) {
    return CoreTimeTypes.Lease;
  }
  return CoreTimeTypes.BulkCoretime;
}
