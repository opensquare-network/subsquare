// @vitest-environment jsdom
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AddProxyFields } from "./popup/addProxy";
import RemoveProxy from "./removeProxy";
import { typeColumn } from "../../profile/proxy/common/columns";

let api, submit, fee, root, container;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/components/popupWithSigner", () => ({
  default: () => null,
}));
vi.mock("next-common/components/popupWithSigner/context", () => ({
  useSignerAccount: () => ({ realAddress: "Alice" }),
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => "Alice",
}));
vi.mock("next-common/components/user/addressUser", () => ({
  default: () => null,
}));
vi.mock("next-common/utils/viewfuncs/formatTimeDuration", () => ({}));
vi.mock("next-common/components/signerPopup/signerWithBalance", () => ({
  default: () => null,
}));
vi.mock("next-common/components/common/tx/txSubmissionButton", () => ({
  default: ({ disabled, getTxFunc }) => {
    submit = getTxFunc;
    return <button disabled={disabled} />;
  },
}));
vi.mock("next-common/components/common/tx/useTxSubmission", () => ({
  default: ({ getTxFunc }) => ({ doSubmit: getTxFunc }),
}));
vi.mock("next-common/components/common/tx/submitRemoveButton", () => ({
  default: ({ onClick }) => <button onClick={onClick} />,
}));
vi.mock(
  "next-common/components/preImages/createPreimagePopup/fields/useAddressComboField",
  () => ({
    default: () => ({ value: "Bob" }),
  }),
);
vi.mock("next-common/components/select", () => ({
  default: ({ options, onChange }) =>
    options.map((option) => (
      <span key={option.value} onClick={() => onChange(option)}>
        {option.label}
      </span>
    )),
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/lib/input/number", () => ({ default: "input" }));
vi.mock("next-common/components/setting/styled", () => ({ InfoMessage: "p" }));
vi.mock("react-redux", () => ({ useDispatch: () => vi.fn() }));
vi.mock("next-common/store/reducers/toastSlice", () => ({
  newErrorToast: vi.fn(),
  newSuccessToast: vi.fn(),
}));
vi.mock("next-common/utils", () => ({ isSameAddress: (a, b) => a === b }));
vi.mock("next-common/components/estimatedGas", () => ({
  default: ({ getTxFunc }) => {
    fee = getTxFunc;
    return null;
  },
}));
vi.mock(
  "next-common/components/summary/newProposalQuickStart/common/advanceSettings",
  () => ({ default: ({ children }) => children }),
);

function connection(defKeys = ["Any", "Track"]) {
  const addProxy = vi.fn();
  addProxy.meta = { args: [null, { type: "ProxyType" }] };
  const id = { toNumber: () => 41 };
  const info = { toJSON: () => ({ name: "kill switch bots\0" }) };
  return {
    registry: { createType: () => ({ defKeys }) },
    consts: { fellowshipReferenda: { tracks: [[id, info]] } },
    tx: { proxy: { addProxy, removeProxy: vi.fn() } },
  };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  api = connection();
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

function select(label) {
  const option = [...container.querySelectorAll("span")].find(
    (el) => el.textContent === label,
  );
  act(() => option.click());
}

it("requires a live track selection for both fee and submit and clears stale choices", () => {
  act(() => root.render(<AddProxyFields />));
  select("Track");
  expect(container.querySelector("button").disabled).toBe(true);
  fee();
  submit();
  expect(api.tx.proxy.addProxy).not.toHaveBeenCalled();

  select("#41 Kill Switch Bots");
  expect(container.querySelector("button").disabled).toBe(false);
  fee();
  submit();
  expect(api.tx.proxy.addProxy.mock.calls).toEqual(
    Array(2).fill(["Bob", { Track: 41 }, 0]),
  );

  select("Any");
  submit();
  expect(api.tx.proxy.addProxy).toHaveBeenLastCalledWith("Bob", "Any", 0);
  select("Track");
  expect(container.querySelector("button").disabled).toBe(true);

  select("#41 Kill Switch Bots");
  api = connection(["Any"]);
  act(() => root.render(<AddProxyFields />));
  submit();
  expect(api.tx.proxy.addProxy).not.toHaveBeenCalled();
});

it("renders and removes the exact type and delay from storage", () => {
  const data = { delegate: "Bob", proxyType: { track: 42 }, delay: 10 };
  act(() =>
    root.render(
      <>
        {typeColumn.render(data)}
        <RemoveProxy data={data} />
      </>,
    ),
  );
  expect(container.textContent).toContain("Track #42");
  act(() => container.querySelector("button").click());
  expect(api.tx.proxy.removeProxy).toHaveBeenCalledWith(
    "Bob",
    { Track: 42 },
    10,
  );
});
