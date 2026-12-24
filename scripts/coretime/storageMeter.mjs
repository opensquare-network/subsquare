import { Buffer } from "node:buffer";

export function meterStorage(provider) {
  const stats = { requests: 0, queries: {}, items: 0, jsonBytes: 0 };
  return {
    stats,
    provider(notify) {
      const connection = provider((message) => {
        const result = message.params?.result;
        if (result?.event === "operationStorageItems") {
          stats.items += result.items.length;
          stats.jsonBytes += Buffer.byteLength(JSON.stringify(message));
        }
        notify(message);
      });
      return {
        send(message) {
          if (message.method === "chainHead_v1_storage") {
            stats.requests++;
            for (const { type } of message.params[2]) {
              stats.queries[type] = (stats.queries[type] ?? 0) + 1;
            }
          }
          connection.send(message);
        },
        disconnect: () => connection.disconnect(),
      };
    },
  };
}
