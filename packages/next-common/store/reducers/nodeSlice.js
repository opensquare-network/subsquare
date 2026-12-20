import { createSlice } from "@reduxjs/toolkit";
import getChainSettings from "../../utils/consts/settings";
import safeLocalStorage from "next-common/utils/safeLocalStorage";
import { random } from "lodash-es";

const chain = process.env.NEXT_PUBLIC_CHAIN;

export function getEnvEndpoints() {
  const envSetting = process.env.NEXT_PUBLIC_TEST_ENDPOINTS;
  if (!envSetting) {
    return null;
  }

  const items = envSetting.split("|");
  if (items.length <= 0) {
    return null;
  }

  return items.map((item) => {
    const [name, url] = item.split(";");
    return { name, url };
  });
}

const endpointsFromEnv = getEnvEndpoints();

export function getAllRpcUrls(chain) {
  const envEndpoints = getEnvEndpoints();
  if ((envEndpoints || []).length >= 1) {
    return envEndpoints.map((item) => item.url);
  }

  const settings = getChainSettings(chain);
  return settings.endpoints.map((item) => item.url);
}

export function getInitNodeUrl(chain, candidateUrls = getAllRpcUrls(chain)) {
  let localNodeUrl = null;
  try {
    localNodeUrl = safeLocalStorage.getItem(`nodeUrl-${chain}`);
  } catch {
    // ignore parse error
  }

  if (candidateUrls.length <= 0) {
    throw new Error(`Can not find nodes for ${chain}`);
  }
  if (localNodeUrl && candidateUrls.includes(localNodeUrl)) {
    return localNodeUrl;
  }

  const cap = candidateUrls.length > 3 ? 2 : candidateUrls.length - 1;
  const randomIndex = random(cap);
  return candidateUrls[randomIndex];
}

function startAttempt(state, url) {
  state.currentNode = url;
  state.attempt = (state.attempt ?? 0) + 1;
  state.exhausted = false;
}

function isCurrentAttempt(state, { url, attempt }) {
  return state.currentNode === url && (state.attempt ?? 0) === attempt;
}

const nodeSlice = createSlice({
  name: "node",
  initialState: {
    chain,
    currentNode: getInitNodeUrl(chain),
    nodes: endpointsFromEnv || getChainSettings(chain).endpoints,
  },
  reducers: {
    setCurrentNode(state, { payload }) {
      const { url, refresh, saveLocalStorage = true } = payload;
      const beforeUrl = state.currentNode;

      state.failedNodes = [];
      startAttempt(state, url);
      state.nodes = (state.nodes || []).map((item) => {
        if (item.url === beforeUrl) {
          return { ...item, update: true };
        } else {
          return item;
        }
      });

      if (saveLocalStorage) {
        safeLocalStorage.setItem(`nodeUrl-${state.chain}`, url);
      }

      if (refresh) {
        window.location.reload();
      }
    },
    removeCurrentNode(state) {
      safeLocalStorage.removeItem(`nodeUrl-${state.chain}`);
      state.failedNodes = [];
      startAttempt(state, null);
    },
    rpcFailed(state, { payload }) {
      // Both clients may report the same failure before React renders the next node.
      if (!isCurrentAttempt(state, payload) || state.exhausted) return;
      state.failedNodes ??= [];
      state.failedNodes.push(payload.url);
      const next = state.nodes.find(
        ({ url }) => url && !state.failedNodes.includes(url),
      );
      if (next) startAttempt(state, next.url);
      else state.exhausted = true;
    },
    retryRpc(state, { payload }) {
      if (!isCurrentAttempt(state, payload)) return;
      const url = state.failedNodes?.[0] ?? state.currentNode;
      state.failedNodes = [];
      startAttempt(state, url);
    },
    rpcStable(state, { payload }) {
      if (isCurrentAttempt(state, payload) && !state.exhausted)
        state.failedNodes = [];
    },
    setNodesDelay(state, { payload }) {
      (payload || []).forEach((item) => {
        const node = (state.nodes || []).find((node) => item.url === node.url);
        if (node) node.delay = item.delay;
      });
    },
  },
});

export const currentNodeSelector = (state) => state.node?.currentNode;
export const nodesSelector = (state) => state.node?.nodes;

export const {
  setCurrentNode,
  removeCurrentNode,
  setNodesDelay,
  rpcFailed,
  retryRpc,
  rpcStable,
} = nodeSlice.actions;

export default nodeSlice.reducer;
