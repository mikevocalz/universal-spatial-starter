/// <reference path="./html/styles.d.ts" />
'use client';
import type { ReactNode } from 'react';
import { Label, Paragraph, View } from './html/elements.web';
import './html/host.css';

/** DOM-host skin of the existing form field composition; Payload supplies its translated slots. */
export interface HostFormFieldProps {
  id: string;
  label: ReactNode;
  children: ReactNode;
  error?: string;
  hint?: ReactNode;
  className?: string;
  required?: boolean;
  labelSlot?: ReactNode;
  errorSlot?: ReactNode;
  descriptionSlot?: ReactNode;
  beforeInput?: ReactNode;
  afterInput?: ReactNode;
}
export function FormField({ id, label, children, error, hint, className, required, labelSlot, errorSlot, descriptionSlot, beforeInput, afterInput }: HostFormFieldProps) {
  return <View className={'acme-admin acme-form-field ' + (className ?? '')}>
    {labelSlot ?? <Label htmlFor={id} className="acme-title">{label}{required ? ' *' : ''}</Label>}
    {beforeInput}
    {children}
    {afterInput}
    {errorSlot ?? (error ? <Paragraph id={id + '-error'} className="acme-warning" role="alert">{error}</Paragraph> : null)}
    {descriptionSlot ?? (hint ? <Paragraph id={id + '-hint'} className="acme-muted">{hint}</Paragraph> : null)}
  </View>;
}
