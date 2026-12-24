import { createClient } from "polkadot-api";
import { getWsProvider } from "polkadot-api/ws";
import { meterStorage } from "./storageMeter.mjs";

const chain = process.argv[2];
if (!["polkadot", "kusama"].includes(chain)) {
  throw new Error("Specify polkadot or kusama");
}
const meter = meterStorage(
  getWsProvider(`wss://${chain}-coretime-rpc.polkadot.io`),
);
const client = createClient(meter.provider);
const subscriptions = [];
const started = Date.now();
const snapshots = {};
let timer;
try {
  const { Broker } = client.getUnsafeApi().query;
  await new Promise((resolve, reject) => {
    timer = setTimeout(
      () =>
        reject(new Error("Timed out waiting for five blocks per subscription")),
      120000,
    );
    const streams = {
      Regions: Broker.Regions.watchEntries({ at: "best" }),
      PotentialRenewals: Broker.PotentialRenewals.watchEntries({ at: "best" }),
      AutoRenewals: Broker.AutoRenewals.watchValue({ at: "best" }),
    };
    const blocks = Object.keys(streams).map(() => new Set());
    Object.entries(streams).forEach(([name, stream], i) => {
      subscriptions.push(
        stream.subscribe({
          next({ block, entries, value }) {
            blocks[i].add(block.hash);
            snapshots[name] = {
              blocks: blocks[i].size,
              rows: (entries ?? value).length,
            };
            if (blocks.every((seen) => seen.size >= 5)) resolve();
          },
          error: reject,
        }),
      );
    });
  });
  if (!meter.stats.requests)
    throw new Error("No chainHead_v1_storage calls observed");
} finally {
  clearTimeout(timer);
  for (const subscription of subscriptions) subscription.unsubscribe();
  client.destroy();
  console.log(
    JSON.stringify(
      { chain, elapsedMs: Date.now() - started, snapshots, ...meter.stats },
      null,
      2,
    ),
  );
}
