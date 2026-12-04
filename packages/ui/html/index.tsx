'use client';
/**
 * §7 semantic primitives over Expo HTML Elements — packages/ui/primitives.
 * Real semantic HTML on web; RN primitives with correct accessibility roles
 * on native. Pure props→view (the css() shim is the one styling boundary).
 *
 * Internal navigation uses solito/link in screens — the Link here is the
 * semantic anchor primitive (external/document links).
 */
import '../rn-globals-shim';
import React from 'react';
import {
  Div, Main as EMain, Header as EHeader, Footer as EFooter, Nav as ENav,
  Section as ESection, Article as EArticle, Aside as EAside,
  H1, H2, H3, H4, H5, H6, P as EP, Span, Time as ETime, A,
  UL, LI, Table as ETable, THead, TBody, TR, TD, TH,
} from '@expo/html-elements';
import type { Role } from 'react-native';
import { css, type CN } from './css';
import { bodyFace, withBodyFace } from './body-font';
import {
  LocalizedArticleBase, FigcaptionBase, AddressBase, DetailsBase, SummaryBase,
  FieldsetBase, LegendBase, SelectBase, OptionBase,
  ButtonBase, InputBase, TextareaBase, LabelBase, FormBase,
  FigureBase, DescriptionListBase, DescriptionTermBase, DescriptionDetailsBase,
  OrderedListBase, TableCaptionBase, SearchBase, OutputBase, VisuallyHiddenBase,
} from './dom';

// ---- layout -------------------------------------------------------------

export const Page = /*#__PURE__*/ css(
  (props: React.ComponentProps<typeof Div>) => <Div {...props} />,
  'Page',
);
export const Main = /*#__PURE__*/ css(EMain, 'Main');
export const Header = /*#__PURE__*/ css(EHeader, 'Header');
export const Footer = /*#__PURE__*/ css(EFooter, 'Footer');
export const Nav = /*#__PURE__*/ css(ENav, 'Nav');
export const Section = /*#__PURE__*/ css(ESection, 'Section');
export const Article = /*#__PURE__*/ css(EArticle, 'Article');
export const LocalizedArticle = /*#__PURE__*/ css(LocalizedArticleBase, 'LocalizedArticle');
export const Aside = /*#__PURE__*/ css(EAside, 'Aside');

// A real <figure> on web (dom fork; REPO_MAP gap #12), role="figure" on native.
export const Figure = /*#__PURE__*/ css(FigureBase, 'Figure');
export const Figcaption = /*#__PURE__*/ css(FigcaptionBase, 'Figcaption');
export const Address = /*#__PURE__*/ css(AddressBase, 'Address');
export const Details = /*#__PURE__*/ css(DetailsBase, 'Details');
export const Summary = /*#__PURE__*/ css(SummaryBase, 'Summary');

// ---- content ------------------------------------------------------------

const HEADINGS = {
  1: /*#__PURE__*/ css(H1, 'H1'), 2: /*#__PURE__*/ css(H2, 'H2'), 3: /*#__PURE__*/ css(H3, 'H3'),
  4: /*#__PURE__*/ css(H4, 'H4'), 5: /*#__PURE__*/ css(H5, 'H5'), 6: /*#__PURE__*/ css(H6, 'H6'),
} as const;
export type HeadingProps = React.ComponentProps<typeof H1> & CN & {
  level?: 1 | 2 | 3 | 4 | 5 | 6;
};
export function Heading({ level = 1, ...props }: HeadingProps) {
  const Tag = HEADINGS[level];
  return <Tag {...props} className={withBodyFace(props.className)} />;
}

// RNW maps role="paragraph" to a real <p>; RN's Role type lags behind, hence the cast.
export const Paragraph = bodyFace(/*#__PURE__*/ css(
  (props: React.ComponentProps<typeof EP>) => <EP role={'paragraph' as Role} {...props} />,
  'Paragraph',
), 'Paragraph');
export const Text = bodyFace(/*#__PURE__*/ css(Span, 'Text'), 'Text');
export const Time = bodyFace(/*#__PURE__*/ css(ETime, 'Time'), 'Time');

// ---- lists ----------------------------------------------------------------

export const List = /*#__PURE__*/ css(UL, 'List');
export const ListItem = bodyFace(/*#__PURE__*/ css(LI, 'ListItem'), 'ListItem');
/** `<ol>`: an ordered list (a sequence the reader needs in order). */
export const OrderedList = /*#__PURE__*/ css(OrderedListBase, 'OrderedList');
/** `<dl>`: name/value groups. Children are DescriptionTerm + DescriptionDetails pairs. */
export const DescriptionList = /*#__PURE__*/ css(DescriptionListBase, 'DescriptionList');
/** `<dt>`: the name in a DescriptionList group. */
export const DescriptionTerm = /*#__PURE__*/ css(DescriptionTermBase, 'DescriptionTerm');
/** `<dd>`: the value in a DescriptionList group. */
export const DescriptionDetails = /*#__PURE__*/ css(DescriptionDetailsBase, 'DescriptionDetails');

// ---- landmarks and live text ------------------------------------------------

/** The `<search>` landmark around a search field and its filters. */
export const Search = /*#__PURE__*/ css(SearchBase, 'Search');
/** `<output>`: a live result (a check, a count). Announced politely when it changes. */
export const Output = /*#__PURE__*/ css(OutputBase, 'Output');
/**
 * Text for assistive technology only (captions, hidden header labels, live
 * announcements). Unstyled by design: it never draws.
 */
export const VisuallyHidden = VisuallyHiddenBase;

// ---- interactive / forms ---------------------------------------------------

// A real <button> on web; Pressable with role="button" on native (dom fork).
export const Button = /*#__PURE__*/ css(ButtonBase, 'Button');
export const Link = bodyFace(/*#__PURE__*/ css(A, 'Link'), 'Link');
export const Form = /*#__PURE__*/ css(FormBase, 'Form');
export const Fieldset = /*#__PURE__*/ css(FieldsetBase, 'Fieldset');
export const Legend = /*#__PURE__*/ css(LegendBase, 'Legend');
// A real <label> on web (dom fork).
export const Label = /*#__PURE__*/ css(LabelBase, 'Label');
// A real <input> on web; single-line TextInput on native (dom fork).
export const Input = /*#__PURE__*/ css(InputBase, 'Input');
// A real <textarea> on web; multiline TextInput on native (dom fork).
export const Textarea = /*#__PURE__*/ css(TextareaBase, 'Textarea');
export const Select = /*#__PURE__*/ css(SelectBase, 'Select');
export const Option = OptionBase;

// ---- table -----------------------------------------------------------------

export const Table = /*#__PURE__*/ css(ETable, 'Table');
export const TableHeader = /*#__PURE__*/ css(THead, 'TableHeader');
export const TableBody = /*#__PURE__*/ css(TBody, 'TableBody');
export const TableRow = /*#__PURE__*/ css(TR, 'TableRow');
export const TableCell = bodyFace(/*#__PURE__*/ css(TD, 'TableCell'), 'TableCell');
export const TableHeaderCell = bodyFace(/*#__PURE__*/ css(TH, 'TableHeaderCell'), 'TableHeaderCell');
/** `<caption>`: the table's name. First child of Table. */
export const TableCaption = /*#__PURE__*/ css(TableCaptionBase, 'TableCaption');
