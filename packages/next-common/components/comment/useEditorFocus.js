import { useCallback, useRef } from "react";

// The editor bundle and the selected input (Markdown or Quill) load separately.
// Keep only the latest click until the input is mounted.
export default function useEditorFocus() {
  const input = useRef(null);
  const pending = useRef(null);

  const reset = useCallback(() => {
    input.current = null;
    pending.current = null;
  }, []);

  function ready(focus, quill) {
    input.current = { focus, quill };
    const action = pending.current;
    pending.current = null;
    action?.(focus, quill);
  }

  function whenReady(action) {
    if (input.current) {
      action(input.current.focus, input.current.quill);
    } else {
      pending.current = action;
    }
  }

  return {
    whenReady,
    reset,
    editorProps: {
      setTextAreaRef: (textarea) => ready(() => textarea.focus()),
      setQuillRef: (quill) =>
        ready(() => quill.setSelection(99999, 0, "api"), quill),
    },
  };
}
