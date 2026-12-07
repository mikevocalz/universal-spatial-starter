'use client';
import { lazy } from 'react';

// The account dashboard has an outer Suspense boundary shared with its staff entry.
export const AccountEntry = lazy(() => import('@acme/app/screens/account/AccountScreen').then(m => ({ default: m.AccountScreen })));
