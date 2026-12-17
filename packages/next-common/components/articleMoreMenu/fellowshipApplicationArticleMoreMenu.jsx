import React, { useRef, useState } from "react";
import {
  OptionWrapper,
  OptionItem,
} from "next-common/components/internalDropdown/styled";
import {
  SystemMore,
  SystemCancel,
  SystemInvalid,
  SystemTimeout,
  SystemClose,
} from "@osn/icons/subsquare";
import { useClickAway } from "react-use";
import { EditMenuItem, ReportMenu } from "./common";
import Tooltip from "next-common/components/tooltip";
import { usePost } from "next-common/context/post";
import { useIsPostAuthor } from "next-common/context/post/useIsPostAuthor";
import useIsAdmin from "next-common/hooks/useIsAdmin";
import dynamicPopup from "next-common/lib/dynamic/popup";
import { getTerminationActions } from "next-common/utils/fellowship/application/termination";
import {
  finalStateActionTextMap,
  fellowshipApplicationStates as states,
} from "next-common/utils/consts/fellowship/application";

const TerminateApplicationPopup = dynamicPopup(() =>
  import("next-common/components/terminateApplicationPopup"),
);

const icons = {
  [states.Rejected]: SystemCancel,
  [states.Invalid]: SystemInvalid,
  [states.TimedOut]: SystemTimeout,
  [states.Closed]: SystemClose,
};

export default function FellowshipApplicationArticleMoreMenu({
  editable,
  setIsEdit,
}) {
  const ref = useRef();
  const [show, setShow] = useState(false);
  const [finalState, setFinalState] = useState(null);
  const isAdmin = useIsAdmin();
  const isAuthor = useIsPostAuthor();
  const actions = getTerminationActions(usePost(), { isAdmin, isAuthor });
  const selected = actions.find(
    (action) => action.type === finalState && !action.disabled,
  );

  useClickAway(ref, () => setShow(false));

  return (
    <div ref={ref} className="relative">
      <SystemMore
        className="w-5 h-5 [&_path]:fill-textTertiary cursor-pointer"
        onClick={() => setShow(!show)}
      />
      <OptionWrapper className={!show && "hidden"}>
        {editable && (
          <EditMenuItem
            onClick={() => {
              setIsEdit(true);
              setShow(false);
            }}
          />
        )}
        {actions.map(({ type, disabled, tip }) => {
          const Icon = icons[type];
          return (
            <Tooltip key={type} content={tip} className="w-full">
              <OptionItem
                className={
                  disabled
                    ? "text-textDisabled [&_path]:fill-textDisabled cursor-not-allowed hover:bg-transparent"
                    : "hover:bg-neutral200"
                }
                onClick={
                  disabled
                    ? undefined
                    : () => {
                        setShow(false);
                        setFinalState(type);
                      }
                }
              >
                <div className="mr-2">
                  <Icon />
                </div>
                <span>{finalStateActionTextMap[type]}</span>
              </OptionItem>
            </Tooltip>
          );
        })}
        <ReportMenu setShow={setShow} />
      </OptionWrapper>
      {selected && (
        <TerminateApplicationPopup
          finalState={selected.type}
          onClose={() => setFinalState(null)}
        />
      )}
    </div>
  );
}
