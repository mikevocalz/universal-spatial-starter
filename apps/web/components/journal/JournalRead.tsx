import type { ReactNode } from 'react';
import { Article, Figure, Header, Heading, Link, List, ListItem, LocalizedArticle, Nav, Paragraph, Section, Text } from '@acme/ui/html';
import { View } from '@acme/ui/html/elements';
import { JournalPhoto } from './JournalPhoto';
import { JournalShelf } from './JournalShelf';
import { JournalDate, JournalLanguage, JournalOriginalLanguage, JournalText } from './JournalLanguage';
import type { projectJournalArticle, projectJournalAuthor } from '../../../../packages/payload/src/blog/public-projection';

type ArticleData = NonNullable<ReturnType<typeof projectJournalArticle>>;
type AuthorData = NonNullable<ReturnType<typeof projectJournalAuthor>>;
export type ThreadComment = { id: string; parentId: string | null; depth: number; body: string; createdAt: string;
  author: { name: string; initials: string } };
export type ThreadData = { comments: readonly ThreadComment[]; locked: boolean };
const title = 'my-0 text-pretty font-display text-4xl font-semibold leading-[1.05] tracking-tight text-text sm:text-5xl lg:text-7xl';
const sectionTitle = 'my-0 font-display text-2xl font-semibold leading-tight text-text md:text-3xl';
const page = 'mx-auto w-full max-w-content-wide px-4 pb-24 pt-9 font-sans text-text sm:px-6 md:px-10 md:pt-14';
const navLink = 'rounded-xs text-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';
const label = 'my-0 font-sans text-xs font-semibold uppercase tracking-[.18em] text-text-muted';

function AuthorMark({ author, large = false }: { author: AuthorData; large?: boolean }) {
  const studio = author.slug === 'atelier-studio' && author.kind === 'organization';
  const initials = author.name.split(/\s+/u).filter(Boolean).slice(0, 2)
    .map(word => Array.from(word)[0] ?? '').join('').toLocaleUpperCase();
  return <View aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full border border-border bg-surface-sunken text-text ${large ? 'size-16 sm:size-20' : 'size-9'}`}>
    <Text className={`font-display leading-none ${studio ? (large ? 'text-[.65rem] font-bold tracking-widest' : 'text-[.38rem] font-bold tracking-wide') : (large ? 'text-3xl font-semibold' : 'text-lg font-semibold')}`}>{studio ? 'ATELIER' : initials}</Text>
  </View>;
}
function PublishedLine({ story }: { story: ArticleData }) {
  return <Paragraph className="my-0 font-sans text-sm text-text-muted">
    <JournalDate iso={story.publishedAt} />
    {' · '}<JournalText item="readingTime" count={story.readingMinutes} />
  </Paragraph>;
}
function Byline({ authors }: { authors: readonly AuthorData[] }) {
  return <List className="my-0 flex list-none flex-wrap items-center gap-x-6 gap-y-3 p-0" aria-label="Authors">
    {authors.map(author => <ListItem key={author.slug}>
      <Link href={`/blog/author/${author.slug}`} className="group flex min-h-11 items-center gap-3 rounded-xs text-text focus-visible:outline-2 focus-visible:outline-focus">
        <AuthorMark author={author} />
        <View className="min-w-0">
          <Text className="block font-sans text-sm font-semibold text-text group-hover:underline">{author.name}</Text>
          {!!author.role && <Text className="block font-sans text-xs text-text-muted">{author.role}</Text>}
        </View>
      </Link>
    </ListItem>)}
  </List>;
}

function StoryCard({ story }: { story: ArticleData }) {
  return <Article className="min-w-0 space-y-3 border-b border-border pb-6">
    <Link href={'/blog/' + story.slug} className="group block rounded-xs text-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus">
      {story.cover && <JournalPhoto cover={story.cover} sizes="(min-width: 80rem) 30vw, (min-width: 48rem) 45vw, 88vw" className="aspect-[3/2] w-full overflow-hidden rounded-surface bg-surface-sunken" />}
      <Heading level={3} {...{ lang: story.language }} className="mb-0 mt-4 text-pretty font-display text-2xl font-semibold leading-tight text-text group-hover:underline md:text-3xl">{story.title}</Heading>
    </Link>
    {!!story.excerpt && <Paragraph {...{ lang: story.language }} className="my-0 max-w-content-measure font-sans text-base leading-relaxed text-text-muted">{story.excerpt}</Paragraph>}
    <PublishedLine story={story} />
    <Byline authors={story.authors} />
  </Article>;
}

function Stories({ stories, heading = <JournalText item="more" /> }: { stories: readonly ArticleData[]; heading?: ReactNode }) {
  if (!stories.length) return null;
  return <Section className="space-y-6 border-t border-border pt-7" aria-labelledby="journal-more-stories">
    <Heading level={2} id="journal-more-stories" className={sectionTitle}>{heading}</Heading>
    <View className={`grid gap-x-8 gap-y-10 md:grid-cols-2 ${stories.length > 2 ? 'xl:grid-cols-3' : ''}`}>
      {stories.map(story => <StoryCard key={story.slug} story={story} />)}
    </View>
  </Section>;
}

function HomeStoryCard({ story }: { story: ArticleData }) {
  return <Article className="w-[82%] shrink-0 snap-start gap-3 sm:w-[56%] lg:w-[42%]">
    <Link href={'/blog/' + story.slug} className="group block rounded-xs text-text focus-visible:outline-2 focus-visible:outline-focus">
      {story.cover && <JournalPhoto cover={story.cover} sizes="(min-width: 64rem) 40vw, 85vw" className="aspect-[3/2] w-full overflow-hidden rounded-surface bg-surface-sunken" />}
      <Heading level={3} {...{ lang: story.language }} className="mb-0 mt-4 font-display text-2xl font-semibold leading-tight text-text group-hover:underline md:text-3xl">{story.title}</Heading>
    </Link>
    {!!story.excerpt && <Paragraph {...{ lang: story.language }} className="my-0 max-w-content-measure font-sans text-base leading-relaxed text-text-muted">{story.excerpt}</Paragraph>}
  </Article>;
}

export function HomeJournal({ stories }: { stories: readonly ArticleData[] }) {
  if (!stories.length) return null;
  return <JournalShelf>{stories.slice(0, 6).map(story => <HomeStoryCard key={story.slug} story={story} />)}</JournalShelf>;
}

export function JournalIndex({ stories }: { stories: readonly ArticleData[] }) {
  const [lead, ...rest] = stories;
  return <JournalLanguage><Section className={`${page} space-y-12 md:space-y-16`}>
    <Header className="grid gap-4 border-b border-border pb-7 md:grid-cols-[minmax(0,1fr)_minmax(16rem,25rem)] md:items-end">
      <Heading className={title}><JournalText item="title" /></Heading>
      <Paragraph className="my-0 max-w-content-measure font-sans text-lg leading-relaxed text-text-secondary"><JournalText item="intro" /></Paragraph>
    </Header>
    {lead ? <Article className={`grid min-w-0 gap-6 md:items-center md:gap-10 ${lead.cover ? 'md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]' : ''}`}>
      {lead.cover && <JournalPhoto cover={lead.cover} sizes="(min-width: 48rem) 58vw, 95vw" className="aspect-[4/3] w-full overflow-hidden rounded-surface bg-surface-sunken md:aspect-[5/4]" priority />}
      <View className="min-w-0 space-y-4 lg:space-y-5">
        <Paragraph className={label}><JournalText item="latest" /></Paragraph>
        <Heading level={2} className="my-0 text-pretty font-display text-3xl font-semibold leading-tight text-text lg:text-5xl"><Link href={`/blog/${lead.slug}`} className="rounded-xs text-text hover:underline focus-visible:outline-2 focus-visible:outline-focus">{lead.title}</Link></Heading>
        {!!(lead.deck || lead.excerpt) && <Paragraph className="my-0 max-w-content-measure font-sans text-base leading-relaxed text-text-secondary lg:text-lg">{lead.deck || lead.excerpt}</Paragraph>}
        <Byline authors={lead.authors} />
        <PublishedLine story={lead} />
        <Link href={`/blog/${lead.slug}`} className={`inline-flex min-h-11 items-center gap-2 font-semibold ${navLink}`}><JournalText item="read" /> <Text aria-hidden={true}>→</Text></Link>
      </View>
    </Article> : <Paragraph className="font-sans text-text-secondary"><JournalText item="empty" /></Paragraph>}
    <Stories stories={rest} />
  </Section></JournalLanguage>;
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
  const contents = story.body.flatMap((section, index) => section.heading ? [{ title: section.heading, id: `journal-section-${index + 1}` }] : []);
  return <JournalLanguage><LocalizedArticle className={`${page} space-y-8 md:space-y-12`} lang={story.language}>
    <Header className="mx-auto w-full max-w-4xl space-y-5 text-left sm:text-center md:space-y-7">
      <Link href="/blog" className={`inline-flex min-h-11 items-center gap-2 text-sm font-semibold ${navLink}`}><Text aria-hidden={true}>←</Text> <JournalText item="title" /></Link>
      <Heading className={title}>{story.title}</Heading>
      <JournalOriginalLanguage original={story.language} />
      {!!story.deck && <Paragraph className="mx-auto my-0 max-w-2xl text-pretty font-sans text-lg leading-relaxed text-text-secondary md:text-2xl">{story.deck}</Paragraph>}
      <View className="flex flex-col flex-wrap gap-x-7 gap-y-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-center">
        <Byline authors={story.authors} />
        <PublishedLine story={story} />
      </View>
    </Header>
    {story.cover && <Figure className="m-0">
      <JournalPhoto cover={story.cover} sizes="(min-width: 80rem) 72rem, 95vw" className="aspect-[4/3] w-full overflow-hidden rounded-surface bg-surface-sunken md:aspect-[2/1]" priority />
    </Figure>}
    <View className={`mx-auto grid w-full max-w-5xl gap-y-8 ${contents.length > 1 ? 'lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-x-12' : ''}`}>
      {contents.length > 1 && <Nav aria-labelledby="journal-toc" className="self-start border-b border-border pb-4 lg:sticky lg:top-28 lg:border-b-0 lg:border-l lg:pb-0 lg:pl-4">
        <Paragraph id="journal-toc" className={label}><JournalText item="contents" /></Paragraph>
        <List className="my-2 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 lg:block lg:space-y-1">
          {contents.map(item => <ListItem key={item.id}><Link href={`#${item.id}`} className={`inline-flex min-h-11 items-center text-sm leading-snug ${navLink}`}>{item.title}</Link></ListItem>)}
        </List>
      </Nav>}
      <View className="mx-auto w-full min-w-0 max-w-3xl space-y-9">
        {story.body.map((section, index) => <Section key={index} id={`journal-section-${index + 1}`} className="scroll-mt-28 space-y-3">
          {!!section.heading && <Heading level={2} className={sectionTitle}>{section.heading}</Heading>}
          <Paragraph className="my-0 whitespace-pre-line font-sans text-lg leading-[1.75] text-text"><ParagraphContent {...section}/></Paragraph>
        </Section>)}
        <Section className="space-y-4 border-y border-border py-6" aria-labelledby="journal-about-author">
          <Heading level={2} id="journal-about-author" className={sectionTitle}><JournalText item={story.authors.length === 1 ? "author" : "authors"} /></Heading>
          <Byline authors={story.authors} />
          {story.authors.map(author => author.bio ? <Paragraph key={author.slug} className="my-0 whitespace-pre-line font-sans text-base leading-relaxed text-text-secondary">{author.bio}</Paragraph> : null)}
        </Section>
        {thread && <Discussion thread={thread}/>}
        <Link href="/blog" className={`inline-flex min-h-11 items-center gap-2 font-semibold ${navLink}`}><Text aria-hidden={true}>←</Text> <JournalText item="all" /></Link>
      </View>
    </View>
  </LocalizedArticle></JournalLanguage>;
}
export function JournalAuthor({ author, stories }: { author: AuthorData; stories: readonly ArticleData[] }) {
  return <JournalLanguage><Section className={`${page} space-y-10`}>
    <Header className="space-y-5">
      <Link href="/blog" className={`inline-flex min-h-11 items-center gap-2 text-sm font-semibold ${navLink}`}><Text aria-hidden={true}>←</Text> <JournalText item="title" /></Link>
      <View className="flex flex-wrap items-center gap-4 sm:gap-6">
        <AuthorMark author={author} large />
        <View className="min-w-0 space-y-1">
          <Heading className={title}>{author.name}</Heading>
          {!!author.role && <Paragraph className="my-0 font-sans text-base text-text-secondary">{author.role}</Paragraph>}
        </View>
      </View>
      {!!author.bio && <Paragraph className="my-0 max-w-2xl whitespace-pre-line font-sans text-lg leading-relaxed text-text-secondary">{author.bio}</Paragraph>}
      {author.website && <Link href={author.website} className={navLink}><JournalText item="website" /></Link>}
    </Header>
    <Stories heading={<JournalText item="byAuthor" />} stories={stories.filter(story => story.authors.some(item => item.slug === author.slug))} />
  </Section></JournalLanguage>;
}

function Replies({ comments, parentId }: { comments: readonly ThreadComment[]; parentId: string | null }) {
  const level = comments.filter(comment => comment.parentId === parentId);
  if (!level.length) return null;
  return <List className={parentId ? 'mt-4 space-y-4 border-l border-border pl-4 sm:pl-6' : 'space-y-6'}>
    {level.map(comment => <ListItem key={comment.id} className="space-y-1">
      <Paragraph className="font-sans text-text-secondary">
        <Text className="font-sans font-semibold text-text">{comment.author.name}</Text>
        {' · '}<JournalDate className="font-sans text-text-secondary" iso={comment.createdAt} />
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
      <JournalText item="comments" count={count} />
    </Heading>
    {thread.locked && <Paragraph className="font-sans text-text-secondary"><JournalText item="closed" /></Paragraph>}
    {count ? <Replies comments={thread.comments} parentId={null}/>
      : !thread.locked && <Paragraph className="font-sans text-text-secondary"><JournalText item="noComments" /></Paragraph>}
  </Section>;
}
