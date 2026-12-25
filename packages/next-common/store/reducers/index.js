import { combineReducers } from "@reduxjs/toolkit";

import toastReducer from "./toastSlice";
import nodeReducer from "./nodeSlice";
import chainReducer from "./chainSlice";
import userReducer from "./userSlice";
import democracy from "./democracy";
import preImagesReducer from "./preImagesSlice";
import myOnChainData from "./myOnChainData";
import multisigSlice from "./multisigSlice";
import multiAccountsSlice from "./multiAccountsSlice";

export const commonReducers = {
  // baseLayout header
  node: nodeReducer, // node switcher
  chain: chainReducer, // network switcher
  // baseLayout global
  user: userReducer, // global connect popup
  toast: toastReducer,
};

const businessReducers = {
  ...democracy,
  preImages: preImagesReducer,
  ...myOnChainData,
  multisig: multisigSlice,
  multiAccounts: multiAccountsSlice,
};

export default combineReducers({
  ...commonReducers,
  ...businessReducers,
});
