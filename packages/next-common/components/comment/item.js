import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Loading from "../loading";
import { useMountedState } from "react-use";
import { HtmlPreviewer, MarkdownPreviewer } from "@osn/previewer";
import { renderMentionIdentityUserPlugin } from "next-common/utils/previewerPlugins/renderMentionIdentityUser";
import IdentityOrAddr from "../IdentityOrAddr";
import { prettyHTML } from "../../utils/viewfuncs";
import CommentActions from "../actions/commentActions";
import { useJumpCommentAnchor } from "./useCommentAnchor";
import CommentItemTemplate from "./itemTemplate";
import { CommentProvider, useComment } from "./context";
import PolkassemblyCommentItem from "./lazyPolkassemblyCommentItem";
import CommentUser from "./user";
import { useCommentActions } from "next-common/sima/context/commentActions";
import { usePost } from "next-common/context/post";
import { getRealField } from "next-common/sima/actions/common";
import useIsCommentProxyAuthor from "next-common/hooks/useIsCommentProxyAuthor";
import { useRootCommentContext, useRootCommentData } from "./rootComment";
import { SubsquareCommentSource } from "./commentSource";
import correctionIpfsEndpointPlugin from "next-common/utils/previewerPlugins/correctionIpfsEndpoint";

const EditInput = dynamic(() => import("../editInput"), { loading: Loading });

function useIsShouldUseSimaCommentEdit() {
  const comment = useComment();
  const { supportSima } = useCommentActions();
  return supportSima && comment.dataSource === "sima";
}

function SimaEditInput({ update, ...props }) {
  const comment = useComment();
  const isProxyAuthor = useIsCommentProxyAuthor();
  return (
    <EditInput
      {...props}
      updateButtonText={isProxyAuthor ? "Update as a proxy" : "Update"}
      update={(content, contentType) =>
        update(
          content,
          contentType,
          isProxyAuthor ? comment.proposer : undefined,
        )
      }
    />
  );
}

function MaybeSimaEditInput(props) {
  const isUseSimaEdit = useIsShouldUseSimaCommentEdit();
  if (isUseSimaEdit) {
    return <SimaEditInput {...props} />;
  }
  return <EditInput {...props} />;
}

function CommentItemImpl({ isSecondLevel, scrollToTopLevelCommentBottom }) {
  const post = usePost();
  const comment = useComment();
  const refCommentTree = useRef();
  const [isEdit, setIsEdit] = useState(false);
  const [loading, setLoading] = useState(false);
  const isMounted = useMountedState();
  const { isCurrentCommentAnchored, currentCommentAnchor, hasRouterAnchor } =
    useJumpCommentAnchor();

  const [showReplies, setShowReplies] = useState(false);
  useEffect(() => {
    if (hasRouterAnchor) {
      setShowReplies(true);
    }
  }, [hasRouterAnchor]);

  const { updateComment } = useCommentActions();
  const replyToComment = useRootCommentData();

  const { reloadRootComment } = useRootCommentContext();

  const scrollToCommentBottom = useCallback(() => {
    if (refCommentTree.current) {
      refCommentTree.current.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }
  }, [refCommentTree]);

  const editComment = async (content, contentType, realAddress) => {
    return await updateComment(
      post,
      replyToComment !== comment ? replyToComment : null,
      comment,
      content,
      contentType,
      getRealField(realAddress),
    );
  };

  return (
    <CommentItemTemplate
      ref={refCommentTree}
      isSecondLevel={isSecondLevel}
      showReplies={showReplies}
      setShowReplies={setShowReplies}
      id={currentCommentAnchor}
      highlight={isCurrentCommentAnchored}
      user={<CommentUser author={comment.author} />}
      commentSource={<SubsquareCommentSource />}
      content={
        <>
          {!isEdit && (
            <>
              {comment.contentType === "markdown" && (
                <MarkdownPreviewer
                  content={comment.content || ""}
                  plugins={[
                    renderMentionIdentityUserPlugin(<IdentityOrAddr />),
                    correctionIpfsEndpointPlugin(),
                  ]}
                  markedOptions={{
                    breaks: true,
                  }}
                />
              )}
              {comment.contentType === "html" && (
                <HtmlPreviewer
                  content={prettyHTML(comment.content)}
                  plugins={[
                    renderMentionIdentityUserPlugin(<IdentityOrAddr />, {
                      targetElement: { tag: "span" },
                    }),
                    correctionIpfsEndpointPlugin(),
                  ]}
                />
              )}
            </>
          )}
          {isEdit && (
            <MaybeSimaEditInput
              editContent={comment.content}
              editContentType={comment.contentType}
              onFinishedEdit={async (reload) => {
                if (reload) {
                  await reloadRootComment();
                }
                if (isMounted()) {
                  setIsEdit(false);
                }
              }}
              update={editComment}
              loading={loading}
              setLoading={setLoading}
            />
          )}
        </>
      }
      actions={
        <CommentActions
          setShowReplies={setShowReplies}
          scrollToNewReplyComment={
            scrollToTopLevelCommentBottom || scrollToCommentBottom
          }
          setIsEdit={setIsEdit}
        />
      }
      renderReplyItem={(reply) =>
        reply.comment_source === "polkassembly" ? (
          <PolkassemblyCommentItem key={reply.id} data={reply} isSecondLevel />
        ) : (
          <CommentItem
            key={reply._id}
            data={reply}
            isSecondLevel
            scrollToTopLevelCommentBottom={
              scrollToTopLevelCommentBottom || scrollToCommentBottom
            }
          />
        )
      }
    />
  );
}

export default function CommentItem({
  data,
  isSecondLevel,
  scrollToTopLevelCommentBottom,
  ...props
}) {
  return (
    <CommentProvider comment={data}>
      <CommentItemImpl
        isSecondLevel={isSecondLevel}
        scrollToTopLevelCommentBottom={scrollToTopLevelCommentBottom}
        {...props}
      />
    </CommentProvider>
  );
}
