'use client';
import { lazy, Suspense, useCallback, useRef, useState } from 'react';
import { FieldDescription, FieldError, FieldLabel, useField, withCondition } from '@payloadcms/ui';
import { Button, Textarea } from '@acme/ui/admin/form-controls';
import { Text } from '@acme/ui/html/host';
import type { TextareaFieldClientProps, Validate } from 'payload';
import { journalEditorValue, type JournalParagraphFormat } from '../blog/inline-format.ts';

const RichEditor = lazy(() => import('./JournalParagraphEditor.tsx'));

function JournalParagraph({ field, path, readOnly, validate }: TextareaFieldClientProps) {
  const validator = useCallback<Validate>(
    (next, context) => validate ? validate(next, { ...context, maxLength: field.maxLength, minLength: field.minLength, required: field.required } as Parameters<NonNullable<TextareaFieldClientProps['validate']>>[1]) : true,
    [field.maxLength, field.minLength, field.required, validate],
  );
  const { value, setValue, disabled, showError, errorMessage, path: formPath, customComponents } = useField<string>({
    potentiallyStalePath: path,
    validate: validate ? validator : undefined,
  });
  const actualPath = formPath || path;
  const inlinePath = actualPath.replace(/(^|\.)paragraph$/, '$1inlineFormat');
  const { value: format, setValue: setFormat } = useField<JournalParagraphFormat | null>({ path: inlinePath });
  const paragraphInput = useRef<HTMLTextAreaElement>(null);
  const locked = Boolean(readOnly || disabled || field.admin?.readOnly);
  const [edit, setEdit] = useState<{ path: string; html: string }>();
  const paragraph = typeof value === 'string' ? value : '';
  const id = 'field-' + actualPath.replace(/\./g, '__');
  const canEditFormat = !locked && inlinePath !== actualPath;
  const editing = inlinePath !== actualPath && edit?.path === actualPath;
  const closeFormatting = () => {
    setEdit(undefined);
    // Wait until the paragraph control is writable again before returning focus.
    requestAnimationFrame(() => paragraphInput.current?.focus());
  };

  return <>
    <Textarea ref={paragraphInput} id={id} name={actualPath} label={field.name} className="field-type textarea" value={paragraph}
      readOnly={locked || editing} required={field.required} maxLength={field.maxLength} minLength={field.minLength} rows={field.admin?.rows}
      error={showError ? errorMessage : undefined} onChangeText={next => {
        if (locked || editing || next === paragraph) return;
        setValue(next);
        if (format != null && inlinePath !== actualPath) setFormat(null);
      }}
      labelSlot={customComponents?.Label ?? <FieldLabel htmlFor={id} path={actualPath} label={field.label ?? field.name} required={field.required} />}
      errorSlot={customComponents?.Error ?? <FieldError path={actualPath} showError={showError} message={errorMessage} />}
      descriptionSlot={customComponents?.Description ?? <FieldDescription path={actualPath} description={field.admin?.description} />}
      beforeInput={customComponents?.BeforeInput} afterInput={customComponents?.AfterInput} />
    {canEditFormat && !editing ? <Button title="Format paragraph" onPress={() => setEdit({ path: actualPath, html: journalEditorValue(paragraph, format) })} /> : null}
    {editing ? <Suspense fallback={<Text role="status">Loading paragraph editor…</Text>}>
      <RichEditor key={actualPath} initial={edit.html} locked={locked} onCancel={closeFormatting}
        onApply={draft => {
          setValue(draft.paragraph);
          setFormat(draft.inlineFormat);
          closeFormatting();
        }} />
    </Suspense> : null}
  </>;
}

export const JournalParagraphField = withCondition(JournalParagraph);
