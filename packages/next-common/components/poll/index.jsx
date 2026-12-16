import React, { useEffect, useState } from "react";
import { useMountedState } from "react-use";
import { useRouter } from "next/router";
import styled from "styled-components";
import Header from "./header";
import Options from "./options";
import VoteButton from "./voteButton";
import nextApi from "../../services/nextApi";
import { newErrorToast } from "next-common/store/reducers/toastSlice";
import { useDispatch } from "react-redux";
import { usePageProps } from "next-common/context/page";
import { usePost } from "next-common/context/post";
import { useEnsureLogin } from "next-common/hooks/useEnsureLogin";

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

export default function Poll() {
  const { poll } = usePost() ?? {};
  const { votes, myVote, detail } = usePageProps();
  if (!poll?._id || !votes || !Array.isArray(poll.options)) return null;
  if (detail?.poll?._id && detail.poll._id !== poll._id) return null;
  return <PollForm key={poll._id} poll={poll} votes={votes} myVote={myVote} />;
}

function usePollExpired(expiresTime) {
  const [expired, setExpired] = useState(() => Date.now() >= expiresTime);
  useEffect(() => {
    let timer;
    function check() {
      const remaining = expiresTime - Date.now();
      setExpired(remaining <= 0);
      // Polls can run for 30 days, longer than the browser timer limit.
      if (remaining > 0) {
        timer = setTimeout(check, Math.min(remaining, 2147483647));
      }
    }
    check();
    return () => clearTimeout(timer);
  }, [expiresTime]);
  return expired;
}

function PollForm({ poll, votes, myVote }) {
  const router = useRouter();
  const dispatch = useDispatch();
  const [selectedOption, setSelectedOption] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { ensureLogin } = useEnsureLogin();
  const isMounted = useMountedState();
  const expired = usePollExpired(poll.expiresTime);
  const disabled = !selectedOption || selectedOption === myVote?.option;

  const onVote = async () => {
    if (disabled || isSubmitting || expired) return;
    setIsSubmitting(true);
    try {
      if (
        !(await ensureLogin()) ||
        !isMounted() ||
        Date.now() >= poll.expiresTime
      ) {
        return;
      }

      const { result, error } = await nextApi.put(`polls/${poll._id}/vote`, {
        option: selectedOption,
      });
      if (!isMounted()) return;
      if (result) await router.replace(router.asPath);
      if (error) {
        dispatch(newErrorToast(error.message));
      }
    } finally {
      if (isMounted()) setIsSubmitting(false);
    }
  };

  return (
    <Wrapper>
      <Header {...poll} expired={expired} />
      <Options
        {...poll}
        votes={votes}
        myVote={myVote}
        selectedOption={selectedOption}
        setSelectedOption={setSelectedOption}
        selectable={!expired && !isSubmitting}
      />
      {!expired && (
        <VoteButton
          onClick={onVote}
          disabled={disabled}
          isSubmitting={isSubmitting}
        />
      )}
    </Wrapper>
  );
}
