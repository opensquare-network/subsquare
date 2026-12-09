const identityBatchSize = 200;

export async function queryIdentityMap(chain, addresses = []) {
  const identities = new Map();
  const chunks = [];

  for (let index = 0; index < addresses.length; index += identityBatchSize) {
    chunks.push(addresses.slice(index, index + identityBatchSize));
  }

  await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_IDENTITY_SERVER_HOST}/${chain}/short-ids`,
          {
            headers: {
              accept: "application/json, text/plain, */*",
              "content-type": "application/json;charset=UTF-8",
            },
            method: "POST",
            body: JSON.stringify({ addresses: chunk }),
          },
        );
        if (!response.ok) {
          throw new Error(`Failed to fetch identities: ${response.status}`);
        }
        const data = await response.json();
        if (!Array.isArray(data)) {
          throw new Error("Invalid identities response");
        }
        const chunkIdentities = new Map(
          data.map((identity) => [identity.address, identity]),
        );

        for (const address of chunk) {
          identities.set(address, chunkIdentities.get(address) || null);
        }
      } catch {
        for (const address of chunk) {
          identities.set(address, null);
        }
      }
    }),
  );

  return identities;
}
