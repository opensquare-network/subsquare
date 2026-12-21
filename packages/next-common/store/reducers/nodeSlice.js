import { createSlice } from "@reduxjs/toolkit";
import getChainSettings from "../../utils/consts/settings";
import {
  clearNodePreferences,
  getInitialNodeSelection,
  saveNodePreferences,
} from "../nodePreferences";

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
  return getInitialNodeSelection(chain, candidateUrls).currentNode;
}

function updateDelay(state, url, delay) {
  for (const node of state.nodes) {
    if (node.url !== url) continue;
    if (delay === undefined) delete node.delay;
    else node.delay = delay;
  }
}

function startAttempt(state, url) {
  updateDelay(state, state.currentNode);
  updateDelay(state, url);
  state.currentNode = url;
  state.attempt = (state.attempt ?? 0) + 1;
  state.exhausted = false;
}

function isCurrentAttempt(state, { url, attempt }) {
  return state.currentNode === url && (state.attempt ?? 0) === attempt;
}

function tryNextNode(state) {
  const next = state.nodes.find(
    ({ url }) => url && !state.failedNodes.includes(url),
  );
  if (next) startAttempt(state, next.url);
  else state.exhausted = true;
}

const nodeSlice = createSlice({
  name: "node",
  initialState: {
    chain,
    ...getInitialNodeSelection(chain, getAllRpcUrls(chain)),
    nodes: endpointsFromEnv || getChainSettings(chain).endpoints,
  },
  reducers: {
    autoSwitchChanged(state, { payload: enabled }) {
      state.autoSwitch = enabled;
      // Discard failures from a previous automatic pass when pinning a node.
      state.failedNodes = state.exhausted ? [state.currentNode] : [];
      if (enabled && state.exhausted) tryNextNode(state);
    },
    nodeSelected(state, { payload: url }) {
      state.failedNodes = [];
      startAttempt(state, url);
    },
    nodeRemoved(state) {
      state.autoSwitch = true;
      state.failedNodes = [];
      startAttempt(state, null);
    },
    rpcFailed(state, { payload }) {
      // Both clients may report the same failure before React renders the next node.
      if (!isCurrentAttempt(state, payload) || state.exhausted) return;
      updateDelay(state, payload.url);
      if (state.autoSwitch === false) {
        state.failedNodes = [payload.url];
        state.exhausted = true;
        return;
      }
      state.failedNodes ??= [];
      state.failedNodes.push(payload.url);
      tryNextNode(state);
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
    setCurrentNodeDelay(state, { payload }) {
      if (!isCurrentAttempt(state, payload) || state.exhausted) return;
      updateDelay(state, payload.url, payload.delay);
    },
    setNodePreviewDelays(state, { payload }) {
      for (const { url, delay } of payload) {
        if (url !== state.currentNode) updateDelay(state, url, delay);
      }
    },
  },
});

export const currentNodeSelector = (state) => state.node?.currentNode;
export const nodesSelector = (state) => state.node?.nodes;
export const autoSwitchSelector = (state) => state.node?.autoSwitch ?? true;

export function setCurrentNode({ url, refresh, saveLocalStorage = true }) {
  return (dispatch, getState) => {
    const state = getState();
    const saved =
      saveLocalStorage &&
      saveNodePreferences(state.node.chain, autoSwitchSelector(state), url);
    // Clicking a healthy fallback makes it the preference without reconnecting.
    if (url === state.node.currentNode && !state.node.exhausted) return;
    dispatch(nodeSlice.actions.nodeSelected(url));
    if (refresh && saved) window.location.reload();
  };
}

export function removeCurrentNode() {
  return (dispatch, getState) => {
    clearNodePreferences(getState().node.chain);
    dispatch(nodeSlice.actions.nodeRemoved());
  };
}

export function setAutoSwitch(enabled) {
  return (dispatch, getState) => {
    const { chain, currentNode } = getState().node;
    // A fallback can be different from the user's original preference.
    saveNodePreferences(chain, enabled, enabled ? undefined : currentNode);
    dispatch(nodeSlice.actions.autoSwitchChanged(enabled));
  };
}

export const {
  setNodePreviewDelays,
  setCurrentNodeDelay,
  rpcFailed,
  retryRpc,
  rpcStable,
} = nodeSlice.actions;

export default nodeSlice.reducer;
