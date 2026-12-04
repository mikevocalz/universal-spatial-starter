'use client';

import './rn-globals-shim';
import type { ComponentProps, FC } from 'react';
import { ScrollView as RNScrollView } from 'react-native';
import { css, type CN } from './html/css';

// Behavioral, not semantic — RNW renders an overflow <div>.
export const ScrollView = /*#__PURE__*/ css(RNScrollView, 'ScrollView', {
  contentContainerClassName: 'contentContainerStyle',
}) as FC<ComponentProps<typeof RNScrollView> & CN & { contentContainerClassName?: string }>;
