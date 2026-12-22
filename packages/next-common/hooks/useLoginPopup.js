import {
  loginOpenSelector,
  setLoginOpen,
  setLoginResult,
} from "next-common/store/reducers/userSlice";
import { useCallback } from "react";
import { useDispatch, useSelector, useStore } from "react-redux";

export function useLoginPopup() {
  const store = useStore();
  const loginPopupOpen = useSelector(loginOpenSelector);
  const dispatch = useDispatch();

  const closeLoginPopup = useCallback(() => {
    dispatch(setLoginOpen(false));
  }, [dispatch]);

  const waitForClose = useCallback(() => {
    return new Promise((resolve) => {
      const interval = setInterval(() => {
        const { user } = store.getState();
        if (!user.loginOpen) {
          clearInterval(interval);
          resolve(user.loginResult);
        }
      }, 100);
    });
  }, [store]);

  return {
    loginPopupOpen,
    openLoginPopup: () => {
      dispatch(setLoginResult(null));
      dispatch(setLoginOpen(true));
    },
    closeLoginPopup,
    waitForClose,
  };
}
