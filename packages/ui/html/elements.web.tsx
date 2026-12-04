/** Pure, ref-preserving web elements of @acme/ui/html. No client boundary,
 * native runtime, stylesheet or global initialization. This is the shared
 * browser platform implementation, including genuine media/canvas handles.
 */
import { createElement, type ComponentPropsWithRef, type JSX } from 'react';

function element<T extends keyof JSX.IntrinsicElements>(tag: T) {
  function SemanticElement(props: ComponentPropsWithRef<T>) { return createElement(tag as string, props); }
  SemanticElement.displayName = 'Semantic(' + tag + ')';
  return SemanticElement;
}

export const Main = /*#__PURE__*/ element('main');
export const Section = /*#__PURE__*/ element('section');
export const Header = /*#__PURE__*/ element('header');
export const View = /*#__PURE__*/ element('div');
export const Paragraph = /*#__PURE__*/ element('p');
export const Text = /*#__PURE__*/ element('span');
export const Link = /*#__PURE__*/ element('a');
export const Table = /*#__PURE__*/ element('table');
export const TableHeader = /*#__PURE__*/ element('thead');
export const TableBody = /*#__PURE__*/ element('tbody');
export const TableRow = /*#__PURE__*/ element('tr');
export const TableHeaderCell = /*#__PURE__*/ element('th');
export const TableCell = /*#__PURE__*/ element('td');
export const TableCaption = /*#__PURE__*/ element('caption');
export const Details = /*#__PURE__*/ element('details');
export const Summary = /*#__PURE__*/ element('summary');
export const List = /*#__PURE__*/ element('ul');
export const ListItem = /*#__PURE__*/ element('li');
export const Label = /*#__PURE__*/ element('label');
export const Input = /*#__PURE__*/ element('input');
export const Textarea = /*#__PURE__*/ element('textarea');
export const Progress = /*#__PURE__*/ element('progress');
export const Meter = /*#__PURE__*/ element('meter');
export const Fieldset = /*#__PURE__*/ element('fieldset');
export const Legend = /*#__PURE__*/ element('legend');
export const NativeDialog = /*#__PURE__*/ element('dialog');
export const Button = /*#__PURE__*/ element('button');
export const Form = /*#__PURE__*/ element('form');
export const Video = /*#__PURE__*/ element('video');
export const Audio = /*#__PURE__*/ element('audio');
export const Canvas = /*#__PURE__*/ element('canvas');
export const Svg = /*#__PURE__*/ element('svg');
export const SvgPath = /*#__PURE__*/ element('path');
/** `<script>` with its code as a text child. React writes the text as is (only `</script` is escaped), so no `dangerouslySetInnerHTML` is needed. A classic script in `<head>` runs while the parser reaches it, before first paint. */
export const Script = /*#__PURE__*/ element('script');
export const H1 = /*#__PURE__*/ element('h1');
export const H2 = /*#__PURE__*/ element('h2');
export const H3 = /*#__PURE__*/ element('h3');
