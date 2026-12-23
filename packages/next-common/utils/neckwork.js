import getChainSettings from "next-common/utils/consts/settings";

// Hydration: https://hydration-explorer.neckwork.net
export function getNeckworkDomain(chain) {
  const { integrations = {} } = getChainSettings(chain) || {};
  return integrations?.neckwork?.domain || null;
}

export function getNeckworkBaseUrl(chain) {
  const domain = getNeckworkDomain(chain);
  return domain ? `https://${domain}.neckwork.net` : null;
}
