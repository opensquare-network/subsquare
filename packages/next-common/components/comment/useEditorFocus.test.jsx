// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useEditorFocus from "./useEditorFocus";

let editor, root;

function Harness() {
  editor = useEditorFocus();
  return null;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  act(() => root.render(<Harness />));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("runs only the latest pending reply when Markdown mounts and focuses immediately on subsequent clicks", () => {
  const textarea = { focus: vi.fn() };
  const first = vi.fn();
  editor.whenReady(first);
  editor.whenReady((focus) => focus());
  expect(textarea.focus).not.toHaveBeenCalled();
  editor.editorProps.setTextAreaRef(textarea);
  editor.editorProps.setTextAreaRef(textarea);
  expect(first).not.toHaveBeenCalled();
  expect(textarea.focus).toHaveBeenCalledTimes(1);
  editor.whenReady((focus) => focus());
  expect(textarea.focus).toHaveBeenCalledTimes(2);
});

it("drops cancelled requests and uses the new Quill instance after reopening", () => {
  const cancelled = vi.fn();
  editor.whenReady(cancelled);
  editor.reset();
  const old = { setSelection: vi.fn() };
  editor.editorProps.setQuillRef(old);
  expect(cancelled).not.toHaveBeenCalled();
  editor.reset();
  const reply = vi.fn((focus) => focus());
  editor.whenReady(reply);
  expect(reply).not.toHaveBeenCalled();
  const current = { setSelection: vi.fn() };
  editor.editorProps.setQuillRef(current);
  expect(reply).toHaveBeenCalledWith(expect.any(Function), current);
  expect(current.setSelection).toHaveBeenCalledTimes(1);
  expect(old.setSelection).not.toHaveBeenCalled();
});
