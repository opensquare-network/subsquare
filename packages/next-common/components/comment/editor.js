import styled, { css } from "styled-components";
import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import ErrorText from "next-common/components/ErrorText";
import Flex from "next-common/components/styled/flex";
import { useMountedState } from "react-use";
import IdentityOrAddr from "../IdentityOrAddr";
import MaybeSplitCommentButton from "../maybeSplitCommentButton";
import SecondaryButton from "next-common/lib/button/secondary";
import { useChain } from "../../context/chain";
import { noop } from "lodash-es";
import Editor from "../editor";
import { usePost } from "next-common/context/post";
import { useCommentActions } from "next-common/sima/context/commentActions";
import { newErrorToast } from "next-common/store/reducers/toastSlice";
import { useDispatch } from "react-redux";
import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import { getRealField } from "next-common/sima/actions/common";
import WatchOnlyTooltip from "next-common/components/watchOnly/tooltip";
import { useIsWatchOnly } from "next-common/context/connectedAccount";
import { WATCH_ONLY_COMMENT_TOOLTIP_TEXT } from "next-common/utils/watchOnly";
import useIsMuted, { MUTED_TOOLTIP_TEXT } from "next-common/hooks/useIsMuted";

const Wrapper = styled.div`
  margin-top: 48px;
  ${(p) =>
    p.isReply &&
    css`
      margin-top: 8px;
    `}
`;

const ButtonWrapper = styled(Flex)`
  margin-top: 16px;
  justify-content: flex-end;

  > :not(:first-child) {
    margin-left: 12px;
  }
`;

function escapeLinkText(text) {
  return text.replace(/\\/g, "\\\\").replace(/([[\]])/g, "\\$1");
}

function useShouldUseSima(toReplyComment) {
  const post = usePost();
  const { shouldUsePostDataSourceForSima } = useCommentBehavior();
  const { supportSima } = useCommentActions();

  if (!supportSima) {
    return false;
  }

  if (toReplyComment) {
    return toReplyComment.dataSource === "sima";
  }

  if (shouldUsePostDataSourceForSima) {
    return post?.dataSource === "sima";
  }

  return true;
}

function CommentEditor(
  {
    isReply,
    onFinishedEdit = noop,
    replyToComment,
    content,
    setContent,
    contentType,
    setContentType,
    setQuillRef = () => {},
    setTextAreaRef,
    users = [],
  },
  ref,
) {
  const dispatch = useDispatch();
  const post = usePost();
  const chain = useChain();
  const router = useRouter();
  const [errors, setErrors] = useState();
  const [loading, setLoading] = useState(false);
  const isMounted = useMountedState();
  const scrollTimerRef = useRef();

  useEffect(() => {
    return () => clearTimeout(scrollTimerRef.current);
  }, []);

  const { createPostComment, createCommentReply } = useCommentActions();

  const shouldUseSima = useShouldUseSima(replyToComment);
  const isWatchOnly = useIsWatchOnly();
  const isMuted = useIsMuted();

  const createComment = async (realAddress) => {
    if (!isMounted()) {
      return;
    }

    setLoading(true);
    try {
      let result;

      if (replyToComment) {
        result = await createCommentReply(
          post,
          replyToComment,
          content,
          contentType,
          getRealField(realAddress),
        );
      } else {
        result = await createPostComment(
          post,
          content,
          contentType,
          getRealField(realAddress),
        );
      }

      if (!isMounted()) {
        return;
      }

      if (result.error) {
        setErrors(result.error);
        dispatch(newErrorToast(result.error.message));
      } else {
        setContent("");
        if (isReply) {
          onFinishedEdit(true);
        } else {
          await router.replace(router.asPath);
          clearTimeout(scrollTimerRef.current);
          scrollTimerRef.current = setTimeout(() => {
            if (isMounted()) {
              window && window.scrollTo(0, document.body.scrollHeight);
            }
          }, 4);
        }
      }
    } catch (e) {
      if (e.message !== "Cancelled") {
        dispatch(newErrorToast(e.message));
      }
    } finally {
      if (isMounted()) {
        setLoading(false);
      }
    }
  };

  const isEmpty = content === "" || content === "<p><br></p>";
  const submitTooltipContent = isMuted
    ? MUTED_TOOLTIP_TEXT
    : isEmpty
    ? "Cannot submit empty content"
    : "";

  const loadSuggestions = (text) => {
    return (users || [])
      .map((user) => ({
        preview: user.name,
        value: user.isKeyRegistered
          ? `[@${user.name}](${user.value}-${chain}) `
          : `[@${escapeLinkText(user.name)}](/user/${user.value}) `,
        address: user.value,
        isKeyRegistered: user.isKeyRegistered,
        chain: chain,
      }))
      .filter((i) => i.preview.toLowerCase().includes(text.toLowerCase()));
  };

  return (
    <Wrapper isReply={isReply}>
      <Editor
        ref={ref}
        value={content}
        onChange={setContent}
        contentType={contentType}
        setContentType={setContentType}
        loadSuggestions={loadSuggestions}
        minHeight={100}
        identifier={<IdentityOrAddr />}
        setQuillRef={setQuillRef}
        setTextAreaRef={setTextAreaRef}
        previewerPlugins={[]}
      />
      {errors?.message && <ErrorText>{errors?.message}</ErrorText>}
      <ButtonWrapper>
        {isReply && (
          <SecondaryButton
            onClick={() => {
              setContent("");
              onFinishedEdit(false);
            }}
          >
            Cancel
          </SecondaryButton>
        )}
        <WatchOnlyTooltip
          content={submitTooltipContent}
          watchOnlyContent={WATCH_ONLY_COMMENT_TOOLTIP_TEXT}
        >
          <MaybeSplitCommentButton
            isSima={shouldUseSima}
            isReply={isReply}
            loading={loading}
            disabled={isEmpty || isWatchOnly || isMuted}
            onClickComment={() => createComment()}
            onClickCommentAsProxy={(realAddress) => {
              createComment(realAddress);
            }}
          />
        </WatchOnlyTooltip>
      </ButtonWrapper>
    </Wrapper>
  );
}

export default React.forwardRef(CommentEditor);
