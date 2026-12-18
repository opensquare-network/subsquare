import { useEffect, useState } from "react";
import Comments from "next-common/components/comment/index";
import CommentEditor from "next-common/components/comment/lazyEditor";
import useEditorFocus from "next-common/components/comment/useEditorFocus";
import useMentionList from "next-common/utils/hooks/useMentionList";
import { useUser } from "../../context/user";
import { useEnsureLogin } from "next-common/hooks/useEnsureLogin";
import PrimaryButton from "next-common/lib/button/primary";
import { useChainSettings } from "next-common/context/chain";

export default function useCommentComponent({ commentsData, loading }) {
  const user = useUser();
  const { sima } = useChainSettings();

  const { whenReady, reset, editorProps } = useEditorFocus();
  const [content, setContent] = useState("");
  const [contentType, setContentType] = useState(
    user?.preference?.editor || "markdown",
  );

  useEffect(() => {
    if (!user) reset();
  }, [user, reset]);
  const focusEditor = () => whenReady((focus) => focus());
  const { ensureLogin, ensureConnect } = useEnsureLogin();
  const users = useMentionList(commentsData);

  let editor = sima ? (
    <div className="flex justify-end mt-4">
      <PrimaryButton
        onClick={() => {
          ensureConnect();
        }}
      >
        Connect
      </PrimaryButton>
    </div>
  ) : (
    <div className="flex justify-end mt-4">
      <PrimaryButton
        onClick={() => {
          ensureLogin();
        }}
      >
        Login
      </PrimaryButton>
    </div>
  );

  if (user) {
    editor = (
      <CommentEditor
        {...editorProps}
        {...{
          contentType,
          setContentType,
          content,
          setContent,
          users,
        }}
      />
    );
  }

  const component = (
    <div>
      <Comments data={commentsData} loading={loading} />
      {editor}
    </div>
  );

  return {
    component,
    focusEditor,
  };
}
