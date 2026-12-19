import { useCallback, useEffect, useState } from "react";
import { backendApi } from "next-common/services/nextApi";
import { CHAIN } from "next-common/utils/constants";
import {
  fellowshipReferendaVoteActionsApi,
  gov2ReferendaVoteActionsApi,
} from "next-common/services/url";

const urlBuilders = {
  gov2: gov2ReferendaVoteActionsApi,
  fellowship: fellowshipReferendaVoteActionsApi,
};

// Charts and popups on the same page can read the same action list. Share one
// request per chain, referendum and type; ignore results after the last
// subscriber leaves or a retry starts a new attempt.
const requests = new Map();

function notify(request) {
  for (const listener of [...request.listeners]) {
    listener();
  }
}

function startRequest(request, force = false) {
  if (request.status === "loading") {
    return request.promise;
  }
  if (!force && request.status === "success") {
    return request.promise;
  }

  const attempt = ++request.attempt;
  request.status = "loading";
  notify(request);

  request.promise = backendApi
    .fetch(request.url)
    .then((response) => {
      if (response?.error || !Array.isArray(response?.result)) {
        throw response?.error ?? new Error("Missing vote actions");
      }
      return response.result;
    })
    .then(
      (voteActions) => {
        if (
          requests.get(request.key) !== request ||
          request.attempt !== attempt
        ) {
          return;
        }
        request.voteActions = voteActions;
        request.status = "success";
        notify(request);
      },
      () => {
        if (
          requests.get(request.key) !== request ||
          request.attempt !== attempt
        ) {
          return;
        }
        request.status = "failed";
        notify(request);
      },
    );

  return request.promise;
}

export default function useVoteActionsQuery(type, referendumIndex) {
  const builder = urlBuilders[type];
  const key =
    builder && referendumIndex != null
      ? `${CHAIN}:${type}:${referendumIndex}`
      : null;
  const url = key ? builder(referendumIndex) : null;

  const [state, setState] = useState(() => ({
    key,
    loading: key != null,
    failed: false,
    voteActions: [],
  }));

  useEffect(() => {
    if (!key) {
      setState({ key: null, loading: false, failed: false, voteActions: [] });
      return;
    }

    let request = requests.get(key);
    if (!request) {
      request = {
        key,
        url,
        subscribers: 0,
        attempt: 0,
        status: "idle",
        voteActions: undefined,
        promise: undefined,
        listeners: new Set(),
      };
      requests.set(key, request);
    }
    request.subscribers += 1;

    const sync = () => {
      setState({
        key,
        loading: request.status === "idle" || request.status === "loading",
        failed: request.status === "failed",
        voteActions: request.voteActions ?? [],
      });
    };

    request.listeners.add(sync);
    if (request.status === "idle") {
      startRequest(request);
    } else {
      sync();
    }

    return () => {
      request.listeners.delete(sync);
      request.subscribers -= 1;
      if (!request.subscribers && requests.get(key) === request) {
        request.attempt += 1;
        requests.delete(key);
      }
    };
  }, [key, url]);

  const retry = useCallback(() => {
    if (!key) return Promise.resolve();
    const request = requests.get(key);
    if (!request) return Promise.resolve();
    return startRequest(request, true);
  }, [key]);

  const current =
    state.key === key
      ? state
      : {
          loading: key != null,
          failed: false,
          voteActions: [],
        };

  return {
    voteActions: current.voteActions,
    loading: current.loading,
    failed: current.failed,
    retry,
  };
}
