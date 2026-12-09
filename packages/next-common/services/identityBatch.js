const identityBatchSize = 200;
const identityRequestTimeout = 15 * 1000;

function getIdentityServerHost() {
  const host = process.env.NEXT_PUBLIC_IDENTITY_SERVER_HOST;
  if (!host) {
    throw new Error("NEXT_PUBLIC_IDENTITY_SERVER_HOST is not configured");
  }

  return host.replace(/\/$/, "");
}

async function requestIdentityChunk(chain, addresses) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), identityRequestTimeout);

  try {
    const response = await fetch(
      `${getIdentityServerHost()}/${chain}/short-ids`,
      {
        headers: {
          accept: "application/json, text/plain, */*",
          "content-type": "application/json;charset=UTF-8",
        },
        method: "POST",
        body: JSON.stringify({ addresses }),
        signal: controller.signal,
      },
    );
    if (!response.ok) {
      throw new Error(`Failed to fetch identities: ${response.status}`);
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      throw new Error("Invalid identities response");
    }

    return new Map(data.map((identity) => [identity.address, identity]));
  } finally {
    clearTimeout(timeout);
  }
}

export async function queryIdentityMapWithFailures(chain, addresses = []) {
  const uniqueAddresses = [...new Set(addresses.filter(Boolean))];
  const identities = new Map();
  const failedAddresses = new Set();
  const errors = [];
  const chunks = [];

  for (
    let index = 0;
    index < uniqueAddresses.length;
    index += identityBatchSize
  ) {
    chunks.push(uniqueAddresses.slice(index, index + identityBatchSize));
  }

  await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const chunkIdentities = await requestIdentityChunk(chain, chunk);
        for (const address of chunk) {
          identities.set(address, chunkIdentities.get(address) || null);
        }
      } catch (error) {
        errors.push(error);
        for (const address of chunk) {
          failedAddresses.add(address);
          identities.set(address, null);
        }
      }
    }),
  );

  return { identities, failedAddresses, errors };
}

export async function queryIdentityMap(chain, addresses = []) {
  const { identities } = await queryIdentityMapWithFailures(chain, addresses);
  return identities;
}
