import { Article, Header, Heading, Link, List, ListItem, LocalizedArticle, Paragraph, Section, Text, Time } from '@acme/ui/html';
import type { projectJournalArticle, projectJournalAuthor } from '../../../../packages/payload/src/blog/public-projection';

type ArticleData = NonNullable<ReturnType<typeof projectJournalArticle>>;
type AuthorData = NonNullable<ReturnType<typeof projectJournalAuthor>>;
export type ThreadComment = { id: string; parentId: string | null; depth: number; body: string; createdAt: string;
  author: { name: string; initials: string } };
export type ThreadData = { comments: readonly ThreadComment[]; locked: boolean };
const date = new Intl.DateTimeFormat('en', { timeZone: 'UTC', dateStyle: 'long' });
const title = 'font-serif text-4xl leading-[1.05] sm:text-6xl';
const reading = 'mx-auto max-w-3xl space-y-8 px-6 py-16 sm:px-12 sm:py-24';
const navLink = 'underline underline-offset-4';

function Stories({ stories }: { stories: readonly ArticleData[] }) {
  if (!stories.length) return <Paragraph>No stories have been published yet.</Paragraph>;
  return <Section className="grid gap-10 sm:grid-cols-2" aria-label="Stories">
    {stories.map(story => <Article key={story.slug} className="space-y-3 border-t border-current/20 pt-6">
      <Heading level={2} className="font-serif text-3xl">
        <Link href={`/blog/${story.slug}`} className={navLink}>{story.title}</Link>
      </Heading>
      {!!story.excerpt && <Paragraph>{story.excerpt}</Paragraph>}
      <Time dateTime={story.publishedAt}>{date.format(new Date(story.publishedAt))}</Time>
    </Article>)}
  </Section>;
}

export function JournalIndex({ stories }: { stories: readonly ArticleData[] }) {
  return <Section className="mx-auto max-w-6xl space-y-16 px-6 py-16 sm:px-12 sm:py-24">
    <Header className="max-w-3xl space-y-5">
      <Heading className={title}>Atelier Journal</Heading>
      <Paragraph className="text-lg">Stories on materials, spaces, and the art of living with design.</Paragraph>
    </Header>
    <Stories stories={stories} />
  </Section>;
}
function ParagraphContent({ paragraph, inlineFormat }: ArticleData['body'][number]) {
  if (!inlineFormat) return paragraph;
  return inlineFormat.runs.map(({ text, marks }, index) => {
    if (marks === 0) return text;
    const className = [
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
      {!!story.deck && <Paragraph className="text-xl">{story.deck}</Paragraph>}
      <Paragraph>By {story.authors.map((author, index) =>
        <Link key={author.slug} href={`/blog/author/${author.slug}`} className={navLink}>
          {index ? ', ' : ''}{author.name}
        </Link>)}</Paragraph>
      <Paragraph>
        <Time dateTime={story.publishedAt}>{date.format(new Date(story.publishedAt))}</Time>
        {' · '}{story.readingMinutes} min read
      </Paragraph>
    </Header>
    {story.body.map((section, index) => <Section key={index} className="space-y-4">
      {!!section.heading && <Heading level={2} className="font-serif text-3xl">{section.heading}</Heading>}
      <Paragraph className="whitespace-pre-line text-lg leading-relaxed"><ParagraphContent {...section}/></Paragraph>
    </Section>)}
    {thread && <Discussion thread={thread}/>}
  </LocalizedArticle>;
}
export function JournalAuthor({ author, stories }: { author: AuthorData; stories: readonly ArticleData[] }) {
  return <Section className={reading}>
    <Header className="space-y-5">
      <Link href="/blog" className={navLink}>Atelier Journal</Link>
      <Heading className={title}>{author.name}</Heading>
      {!!author.role && <Paragraph>{author.role}</Paragraph>}
      {!!author.bio && <Paragraph className="whitespace-pre-line">{author.bio}</Paragraph>}
      {author.website && <Link href={author.website} className={navLink}>Author website</Link>}
    </Header>
    <Stories stories={stories.filter(story => story.authors.some(item => item.slug === author.slug))} />
  </Section>;
}

function Replies({ comments, parentId }: { comments: readonly ThreadComment[]; parentId: string | null }) {
  const level = comments.filter(comment => comment.parentId === parentId);
  if (!level.length) return null;
  return <List className={parentId ? 'mt-4 space-y-4 border-l border-current/20 pl-4 sm:pl-6' : 'space-y-6'}>
    {level.map(comment => <ListItem key={comment.id} className="space-y-1">
      <Paragraph>
        <Text className="font-semibold">{comment.author.name}</Text>
        {' · '}<Time dateTime={comment.createdAt}>{date.format(new Date(comment.createdAt))}</Time>
      </Paragraph>
      <Paragraph className="whitespace-pre-line">{comment.body}</Paragraph>
      <Replies comments={comments} parentId={comment.id}/>
    </ListItem>)}
  </List>;
}

function Discussion({ thread }: { thread: ThreadData }) {
  const count = thread.comments.length;
  return <Section className="space-y-6 border-t border-current/20 pt-10" aria-labelledby="discussion">
    <Heading level={2} id="discussion" className="font-serif text-3xl">
      {count === 1 ? '1 comment' : `${count} comments`}
    </Heading>
    {thread.locked && <Paragraph>Comments are closed on this story.</Paragraph>}
    {count ? <Replies comments={thread.comments} parentId={null}/>
      : !thread.locked && <Paragraph>No comments yet.</Paragraph>}
  </Section>;
}
