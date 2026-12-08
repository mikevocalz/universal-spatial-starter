import { Article, Header, Heading, Link, Paragraph, Section } from '@acme/ui/html';
import type { ReactNode } from 'react';

export const policyLink = 'rounded-xs font-sans text-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus';

export function Policy({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return <Article className="mx-auto w-full max-w-3xl space-y-8 px-4 pb-24 pt-8 md:px-10">
    <Header className="space-y-4 border-b border-border pb-6">
      <Link href="/account/membership/plans" className={policyLink}>Studio+</Link>
      <Heading className="my-0 font-display text-4xl font-bold leading-tight text-text md:text-5xl">{title}</Heading>
      <Paragraph className="font-sans text-lg leading-relaxed text-text">{intro}</Paragraph>
      <Paragraph className="font-sans text-sm text-text-muted">December 6, 2026 · <Link href="#policy-contact" className={policyLink}>Contact Atelier</Link></Paragraph>
    </Header>
    {children}
    <PolicySection title="Contact Atelier" id="policy-contact">
      {process.env.ATELIER_POLICY_CONTACT_EMAIL ? <Link href={`mailto:${process.env.ATELIER_POLICY_CONTACT_EMAIL}`} className={policyLink}>{process.env.ATELIER_POLICY_CONTACT_EMAIL}</Link> : null}
      {' '}Sign in to start a conversation with the Atelier team in your <Link href="/inbox" className={policyLink}>inbox</Link>. For a privacy request, include the email associated with your account and the information or action you are requesting.
    </PolicySection>
  </Article>;
}

export function PolicySection({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return <Section className="space-y-2">
    <Heading level={2} id={id} className="my-0 font-display text-2xl font-semibold leading-tight text-text">{title}</Heading>
    <Paragraph className="my-0 font-sans text-base leading-relaxed text-text-secondary">{children}</Paragraph>
  </Section>;
}
