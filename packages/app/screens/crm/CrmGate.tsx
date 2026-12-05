'use client';
import type { ReactNode } from 'react';
import { Banner } from '@acme/ui';
import { crmCopy } from '../../copy/crm';
import { ActionButton, AuthSection, SessionSkeleton } from '../account/parts';
import { InboxPage, SignedOutNotice } from '../inbox/parts';
import { useCrmAccess } from './parts';

/**
 * The frame both CRM screens share: signed out, not staff, or the role check
 * failed each get their own sentence; staff get `children`.
 */
export function CrmGate({ title, loading, children }: { title: string; loading: string; children: ReactNode }) {
  const { access, retry } = useCrmAccess();
  return (
    <InboxPage title={title} wide>
      {access === 'checking' ? (
        <SessionSkeleton label={loading} />
      ) : access === 'signed-out' ? (
        <SignedOutNotice id="crm-signed-out" heading={crmCopy.signedOutHeading} body={crmCopy.signedOutBody} action={crmCopy.signIn} />
      ) : access === 'not-staff' ? (
        <AuthSection id="crm-not-staff" heading={crmCopy.notStaffHeading} body={crmCopy.notStaffBody} />
      ) : access === 'failed' ? (
        <Banner tone="danger" live="alert" title={crmCopy.loadFailed} action={<ActionButton title={crmCopy.retry} onPress={retry} />} />
      ) : (
        children
      )}
    </InboxPage>
  );
}
