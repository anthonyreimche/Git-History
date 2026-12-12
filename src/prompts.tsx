// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// A small dialogue that asks for a line or two of text, in core's own dialogue
// card: a commit's message, a branch's name, a tag and what it was for.

import { React, api } from "./rt";
import type { DialogContentProps } from "./safelight";

export interface PromptField {
  label: string;
  placeholder?: string;
  initial?: string;
  /** Tooltip on the field. */
  title?: string;
  /** The dialogue's main button stays off until this field has text. */
  required?: boolean;
}

export interface Prompt {
  title: string;
  confirm: string;
  fields: PromptField[];
  /** Why the typed values can't be used, or null. The dialogue stays open and says so. */
  validate?: (values: string[]) => string | null;
}

/** The values typed, in field order, or null when the person cancelled. */
export function ask(prompt: Prompt): Promise<string[] | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (values: string[] | null) => {
      if (settled) return;
      settled = true;
      resolve(values);
    };
    function PromptDialog({ close }: DialogContentProps) {
      const { Dialog } = api.components;
      const { Button, Field, TextInput } = api.ui;
      const t = api.i18n.useT();
      const [values, setValues] = React.useState(() => prompt.fields.map((f) => f.initial ?? ""));
      const [problem, setProblem] = React.useState<string | null>(null);
      const ready = prompt.fields.every((field, i) => !field.required || values[i].trim() !== "");
      const cancel = () => {
        finish(null);
        close();
      };
      const submit = () => {
        if (!ready) return;
        const trimmed = values.map((v) => v.trim());
        const why = prompt.validate?.(trimmed) ?? null;
        setProblem(why);
        if (why) return;
        finish(trimmed);
        close();
      };
      return (
        <Dialog
          title={prompt.title}
          onClose={cancel}
          onSubmit={submit}
          footer={
            <>
              <Button variant="secondary" onClick={cancel}>
                {t("Cancel")}
              </Button>
              <Button variant="primary" disabled={!ready} onClick={submit}>
                {prompt.confirm}
              </Button>
            </>
          }
        >
          <api.ui.Stack gap={8}>
            {prompt.fields.map((field, i) => (
              <Field key={field.label} label={field.label} title={field.title}>
                <TextInput
                  autoFocus={i === 0}
                  aria-label={field.label}
                  placeholder={field.placeholder}
                  value={values[i]}
                  onChange={(v) => {
                    setProblem(null);
                    setValues(values.map((old, j) => (j === i ? v : old)));
                  }}
                />
              </Field>
            ))}
            {problem && (
              <api.ui.Text tone="danger" size="sm" role="alert">
                {problem}
              </api.ui.Text>
            )}
          </api.ui.Stack>
        </Dialog>
      );
    }
    api.ui.openDialog(PromptDialog);
  });
}

export const askName = (): Promise<string | null> =>
  ask({
    title: api.i18n.t("Name your commits"),
    confirm: api.i18n.t("Save"),
    fields: [
      {
        label: api.i18n.t("Your name"),
        placeholder: api.i18n.t("Who the commits are made as"),
        title: api.i18n.t("Shown beside each commit. You can change it later in Preferences ▸ Previews ▸ Your name"),
        required: true,
      },
    ],
  }).then((values) => values?.[0] ?? null);
