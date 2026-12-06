import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JournalAuthor } from '../../../../../components/journal/JournalRead';
import { journalReadEnabled, journalAuthor } from '../../../../../lib/journal';

type Props = { params: Promise<{slug:string}> };
export function generateStaticParams() { return [{ slug:'_journal' }]; }
export default function Page(props: Props) {
  if (!journalReadEnabled()) notFound();
  return <Suspense><AuthorRoute {...props}/></Suspense>;
}
async function AuthorRoute({ params }: Props) {
  const { slug } = await params;
  if (slug === '_journal') notFound();
  const result = await journalAuthor(slug);
  if (!result) notFound();
  return <JournalAuthor {...result}/>;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (slug === '_journal') return { robots: { index: false, follow: false } };
  const result = await journalAuthor(slug);
  return result ? { title:result.author.name, description:result.author.bio,
    alternates:{ canonical:'/blog/author/' + result.author.slug } } :
    { robots:{ index:false, follow:false } };
}
