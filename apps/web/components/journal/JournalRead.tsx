import { Article, Header, Heading, Link, List, ListItem, LocalizedArticle, Paragraph, Section, Text, Time } from '@acme/ui/html';
import { JournalPhoto } from './JournalPhoto';
import { JournalShelf } from './JournalShelf';
import type { projectJournalArticle, projectJournalAuthor } from '../../../../packages/payload/src/blog/public-projection';

type ArticleData = NonNullable<ReturnType<typeof projectJournalArticle>>;
type AuthorData = NonNullable<ReturnType<typeof projectJournalAuthor>>;
export type ThreadComment = { id: string; parentId: string | null; depth: number; body: string; createdAt: string;
  author: { name: string; initials: string } };
export type ThreadData = { comments: readonly ThreadComment[]; locked: boolean };
const date = new Intl.DateTimeFormat('en', { timeZone: 'UTC', dateStyle: 'long' });
const title = 'my-0 font-display text-4xl font-bold leading-tight text-text md:text-5xl';
const sectionTitle = 'my-0 font-display text-2xl font-semibold leading-tight text-text';
const reading = 'mx-auto w-full max-w-3xl space-y-8 px-4 pb-24 pt-8 font-sans text-text md:px-10';
const navLink = 'rounded-xs text-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

function StoryCard({ story, shelf = false }: { story: ArticleData; shelf?: boolean }) {
  return <Article className={shelf ? 'w-[82%] shrink-0 snap-start gap-3 sm:w-[56%] lg:w-[42%]' : 'min-w-0 gap-3'}>
    <Link href={'/blog/' + story.slug} className="group block rounded-xs text-text focus-visible:outline-2 focus-visible:outline-focus">
      {story.cover && <JournalPhoto cover={story.cover} sizes="(min-width: 64rem) 40vw, 85vw" className="aspect-[3/2] w-full overflow-hidden rounded-surface bg-surface-sunken" />}
      <Heading level={shelf ? 3 : 2} className="mb-0 mt-4 font-display text-2xl font-semibold leading-tight text-text group-hover:underline md:text-3xl">{story.title}</Heading>
    </Link>
    {!!story.excerpt && <Paragraph className="my-0 max-w-content-measure font-sans text-base leading-relaxed text-text-muted">{story.excerpt}</Paragraph>}
  </Article>;
}

function Stories({ stories }: { stories: readonly ArticleData[] }) {
  if (!stories.length) return <Paragraph className="font-sans text-text-secondary">No stories have been published yet.</Paragraph>;
  return <Section className="grid gap-8 md:grid-cols-2 xl:grid-cols-3" aria-label="Stories">
    {stories.map(story => <StoryCard key={story.slug} story={story} />)}
  </Section>;
}

export function HomeJournal({ stories }: { stories: readonly ArticleData[] }) {
  if (!stories.length) return null;
  return <JournalShelf>{stories.slice(0, 6).map(story => <StoryCard key={story.slug} story={story} shelf />)}</JournalShelf>;
}

export function JournalIndex({ stories }: { stories: readonly ArticleData[] }) {
  return <Section className="mx-auto w-full max-w-content-wide space-y-10 px-4 pb-24 pt-8 font-sans text-text md:px-10">
    <Header className="max-w-3xl space-y-5">
      <Heading className={title}>Atelier Journal</Heading>
      <Paragraph className="font-sans text-text-secondary text-lg">Room arrangements, material studies and lighting notes from the Atelier showroom.</Paragraph>
    </Header>
    <Stories stories={stories} />
  </Section>;
}
function ParagraphContent({ paragraph, inlineFormat }: ArticleData['body'][number]) {
  if (!inlineFormat) return paragraph;
  return inlineFormat.runs.map(({ text, marks }, index) => {
    if (marks === 0) return text;
    const className = [
      'font-sans text-text',
      (marks & 1) ? 'font-bold' : '',
      (marks & 2) ? 'italic' : '',
      (marks & 4) ? 'underline' : '',
    ].filter(Boolean).join(' ');
    return <Text key={index} className={className}>{text}</Text>;
  });
}

export function JournalArticle({ story, thread }: { story: ArticleData; thread?: ThreadData | null }) {
  return <LocalizedArticle className={reading} lang={story.language}>
    <Header className="space-y-5">
      <Link href="/blog" className={navLink}>Atelier Journal</Link>
      <Heading className={title}>{story.title}</Heading>
      {!!story.deck && <Paragraph className="font-sans text-text-secondary text-xl">{story.deck}</Paragraph>}
      <Paragraph className="font-sans text-text-secondary">By {story.authors.map((author, index) =>
        <Link key={author.slug} href={`/blog/author/${author.slug}`} className={navLink}>
          {index ? ', ' : ''}{author.name}
        </Link>)}</Paragraph>
      <Paragraph className="font-sans text-text-secondary">
        <Time className="font-sans text-text-secondary" dateTime={story.publishedAt}>{date.format(new Date(story.publishedAt))}</Time>
        {' · '}{story.readingMinutes} min read
      </Paragraph>
    </Header>
    {story.cover && <JournalPhoto cover={story.cover} sizes="(min-width: 48rem) 44rem, 100vw" className="aspect-[3/2] w-full overflow-hidden rounded-surface bg-surface-sunken" priority />}
    {story.body.map((section, index) => <Section key={index} className="space-y-4">
      {!!section.heading && <Heading level={2} className={sectionTitle}>{section.heading}</Heading>}
      <Paragraph className="font-sans text-text whitespace-pre-line text-lg leading-relaxed"><ParagraphContent {...section}/></Paragraph>
    </Section>)}
    {thread && <Discussion thread={thread}/>}
  </LocalizedArticle>;
}
export function JournalAuthor({ author, stories }: { author: AuthorData; stories: readonly ArticleData[] }) {
  return <Section className={reading}>
    <Header className="space-y-5">
      <Link href="/blog" className={navLink}>Atelier Journal</Link>
      <Heading className={title}>{author.name}</Heading>
      {!!author.role && <Paragraph className="font-sans text-text-secondary">{author.role}</Paragraph>}
      {!!author.bio && <Paragraph className="font-sans text-text whitespace-pre-line">{author.bio}</Paragraph>}
      {author.website && <Link href={author.website} className={navLink}>Author website</Link>}
    </Header>
    <Stories stories={stories.filter(story => story.authors.some(item => item.slug === author.slug))} />
  </Section>;
}

function Replies({ comments, parentId }: { comments: readonly ThreadComment[]; parentId: string | null }) {
  const level = comments.filter(comment => comment.parentId === parentId);
  if (!level.length) return null;
  return <List className={parentId ? 'mt-4 space-y-4 border-l border-border pl-4 sm:pl-6' : 'space-y-6'}>
    {level.map(comment => <ListItem key={comment.id} className="space-y-1">
      <Paragraph className="font-sans text-text-secondary">
        <Text className="font-sans font-semibold text-text">{comment.author.name}</Text>
        {' · '}<Time className="font-sans text-text-secondary" dateTime={comment.createdAt}>{date.format(new Date(comment.createdAt))}</Time>
      </Paragraph>
      <Paragraph className="font-sans text-text whitespace-pre-line">{comment.body}</Paragraph>
      <Replies comments={comments} parentId={comment.id}/>
    </ListItem>)}
  </List>;
}

function Discussion({ thread }: { thread: ThreadData }) {
  const count = thread.comments.length;
  return <Section className="space-y-6 border-t border-border pt-10" aria-labelledby="discussion">
    <Heading level={2} id="discussion" className={sectionTitle}>
      {count === 1 ? '1 comment' : `${count} comments`}
    </Heading>
    {thread.locked && <Paragraph className="font-sans text-text-secondary">Comments are closed on this story.</Paragraph>}
    {count ? <Replies comments={thread.comments} parentId={null}/>
      : !thread.locked && <Paragraph className="font-sans text-text-secondary">No comments yet.</Paragraph>}
  </Section>;
}
