/// <reference path="./styles.d.ts" />
'use client';
/**
 * Semantic DOM host of the existing @acme/ui/html layer.
 * Payload's RSC/Vite and Medusa's Vite hosts do not have the RNW runtime.
 * Keep all actual element creation here, never in application components.
 * No React Native, Expo, graphics, or backend imports. The shared DOM
 * select/button implementation and the host stylesheet own the platform
 * event and token mapping. Universal screens continue to use @acme/ui/html.
 */
import { createElement, type ComponentPropsWithRef, type JSX } from 'react';
import { ButtonBase, SelectBase } from './dom.web';
import './host.css';

function element<T extends keyof JSX.IntrinsicElements>(tag: T) {
  function SemanticElement(props: ComponentPropsWithRef<T>) {
    return createElement(tag as string, props);
  }
  SemanticElement.displayName = 'Semantic(' + tag + ')';
  return SemanticElement;
}

export const Section = element('section');
export const Header = element('header');
export const View = element('div');
export const Paragraph = element('p');
export const Text = element('span');
export const Link = element('a');
export const Table = element('table');
export const TableHeader = element('thead');
export const TableBody = element('tbody');
export const TableRow = element('tr');
export const TableHeaderCell = element('th');
export const TableCell = element('td');
export const TableCaption = element('caption');
export const Details = element('details');
export const Summary = element('summary');
export const List = element('ul');
export const ListItem = element('li');
export const Label = element('label');
export const Input = element('input');
export const Textarea = element('textarea');
export const Progress = element('progress');
export const Fieldset = element('fieldset');
export const Legend = element('legend');
export const NativeDialog = element('dialog');
export const Button = ButtonBase;
export const Select = SelectBase;
const H2 = element('h2');
const H3 = element('h3');
export function Heading({ level = 2, ...props }: ComponentPropsWithRef<'h2'> & { level?: 2 | 3 }) {
  return level === 3 ? <H3 {...props} /> : <H2 {...props} />;
}
