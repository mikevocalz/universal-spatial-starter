import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Paragraph } from '@acme/ui/html';
import { JournalAuthor } from '../../../../../components/journal/JournalRead';
import { journalReadEnabled, journalAuthor } from '../../../../../lib/journal';

type Props = { params: Promise<{slug:string}> };
export default function Page(props: Props) {
  if (!journalReadEnabled()) notFound();
  return <Suspense fallback={<Paragraph role="status" className="mx-auto max-w-3xl px-4 py-10 text-text-secondary">Loading author…</Paragraph>}><AuthorRoute {...props}/></Suspense>;
}
async function AuthorRoute({ params }: Props) {
  const { slug } = await params;
  const result = await journalAuthor(slug);
  if (!result) notFound();
  return <JournalAuthor {...result}/>;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await journalAuthor(slug);
  return result ? { title:result.author.name, description:result.author.bio,
    alternates:{ canonical:'/blog/author/' + result.author.slug } } :
    { robots:{ index:false, follow:false } };
}
