import { useEffect } from "react";
import { useDispatch } from "react-redux";
import {
  setReferendaInActive,
  setReferendaIssuance,
} from "../../store/reducers/referenda/issuance";
import { useContextApi } from "next-common/context/api";

export default function useSubActiveIssuance() {
  const api = useContextApi();
  const dispatch = useDispatch();

  useEffect(() => {
    if (!api) {
      return;
    }

    const subscriptions = [];
    let cancelled = false;

    function subscribe(query, onValue) {
      if (typeof query !== "function") {
        return;
      }

      const subscription = { stopped: false, unsubscribe: null };
      subscriptions.push(subscription);

      let result;
      try {
        result = query((value) => {
          if (cancelled || subscription.stopped) {
            return;
          }
          onValue(value);
        });
      } catch (error) {
        console.error("Failed to subscribe active issuance", error);
        return;
      }

      Promise.resolve(result).then(
        (unsubscribe) => {
          if (cancelled || subscription.stopped) {
            unsubscribe?.();
          } else {
            subscription.unsubscribe = unsubscribe;
          }
        },
        (error) => {
          if (!cancelled && !subscription.stopped) {
            console.error("Failed to subscribe active issuance", error);
          }
        },
      );
    }

    const balances = api.query?.balances;
    subscribe(balances?.totalIssuance, (issuance) => {
      dispatch(setReferendaIssuance(issuance.toString()));
    });
    subscribe(balances?.inactiveIssuance, (inactive) => {
      dispatch(setReferendaInActive(inactive.toString()));
    });

    return () => {
      cancelled = true;
      for (const subscription of subscriptions) {
        subscription.stopped = true;
        if (typeof subscription.unsubscribe === "function") {
          subscription.unsubscribe();
        }
        subscription.unsubscribe = null;
      }
    };
  }, [api, dispatch]);
}
