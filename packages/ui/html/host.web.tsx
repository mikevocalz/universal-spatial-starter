/// <reference path="./styles.d.ts" />
'use client';
/** Styled, React-DOM-only host of the semantic HTML kit for admin surfaces. */
import type { ComponentPropsWithRef } from 'react';
import { H2, H3 } from './elements.web';
import { ButtonBase, SelectBase } from './dom.web';
import './host.css';
export { Section, Header, View, Paragraph, Text, Link, Table, TableHeader, TableBody, TableRow, TableHeaderCell, TableCell, TableCaption, Details, Summary, List, ListItem, Label, Input, Textarea, Progress, Fieldset, Legend, NativeDialog } from './elements.web';
export { DirectionIcon } from './direction-icon.web';
export const Button = ButtonBase;
export const Select = SelectBase;
export function Heading({ level = 2, ...props }: ComponentPropsWithRef<'h2'> & { level?: 2 | 3 }) {
  return level === 3 ? <H3 {...props} /> : <H2 {...props} />;
}
