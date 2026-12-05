import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import TopNavBar from "@/components/nav/TopNavBar";
import DecemberBuildNight from "@/components/chapters/DecemberBuildNight";
import ChapterCard from "@/components/chapters/ChapterCard";
import { eventForListing, eventPath } from "@/config/chapter-events";
import { CHAPTERS, CHAPTER_SLUGS, getChapter } from "@/config/chapters";
import type { Chapter } from "@/config/chapters";
import { formatEventDay, getChapterSnapshot } from "@/lib/meetup";
import type { ChapterSnapshot } from "@/types";

export const revalidate = 0;

const PRODUCTION_URL = "https://promptengineers.ai/";
const SLACK_INVITE_URL =
  "https://join.slack.com/t/promptengineersai/shared_invite/zt-3t4w1meid-10gQHbgoWO~UYPJprH~Cyw";

const MEETUP_TIME_WINDOW: Record<string, string> = {
  "st-george": "6–9 PM",
};

const BUILD_NIGHT_COPY = {
  lead: "A casual monthly meetup for people making things with AI. Bring a laptop, or just bring questions.",
  format:
    "Demos and Q&A first, then networking for the rest of the night. Anyone is welcome to show what they're working on and get feedback.",
  audience: "Developers, founders, students, and the AI-curious.",
  emphasis: "You don't need to code.",
  nextEventPending: "Next event to be announced",
};

type ChapterPageProps = {
  params: { slug: string };
};

type ChapterCopy = {
  title: string;
  heading: string;
  description: string;
};

function chapterCopy(chapter: Chapter): ChapterCopy {
  const place = `${chapter.city}, ${chapter.state}`;

  if (chapter.slug === "st-george") {
    return {
      title: `AI Build Night — ${place}`,
      heading: `AI Build Night — ${chapter.name}`,
      description: `A casual monthly meetup in ${place} for people making things with AI. Bring a laptop, or just bring questions. ${BUILD_NIGHT_COPY.emphasis}`,
    };
  }

  return {
    title: `${place} Chapter`,
    heading: place,
    description: `The Prompt Engineers AI chapter in ${place}. Monthly meetups for developers and builders exploring LLMs, agents, and applied AI. RSVP on Meetup.`,
  };
}

function requireChapter(slug: string): Chapter {
  const chapter = getChapter(slug);
  if (!chapter) notFound();
  return chapter;
}

export function generateStaticParams() {
  return CHAPTER_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: ChapterPageProps): Promise<Metadata> {
  const chapter = requireChapter(params.slug);
  const copy = chapterCopy(chapter);
  const ogImage = `/images/og-chapter-${chapter.slug}.png`;
  const url = `${PRODUCTION_URL}chapters/${chapter.slug}`;

  return {
    title: copy.title,
    description: copy.description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title: copy.title,
      description: copy.description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: copy.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: copy.description,
      images: [ogImage],
    },
  };
}

function rsvpUrl({ chapter, nextEvent }: ChapterSnapshot): string | null {
  return nextEvent?.url ?? (chapter.meetupUrl || null);
}

function BuildNightDetails({ snapshot }: { snapshot: ChapterSnapshot }) {
  const { chapter, nextEvent } = snapshot;
  const segments = [
    nextEvent
      ? formatEventDay(nextEvent.dateTime) ?? nextEvent.dateTime
      : BUILD_NIGHT_COPY.nextEventPending,
    MEETUP_TIME_WINDOW[chapter.slug] ?? null,
    chapter.venue ?? null,
  ].filter((segment): segment is string => segment !== null);

  return (
    <div className="space-y-6 text-lg leading-relaxed text-gray-200">
      <p className="text-3xl font-bold leading-tight text-white sm:text-4xl">
        {BUILD_NIGHT_COPY.emphasis}
      </p>
      <p>{BUILD_NIGHT_COPY.lead}</p>
      <p>{BUILD_NIGHT_COPY.format}</p>
      <p>{BUILD_NIGHT_COPY.audience}</p>
      <p className="text-base text-gray-400">
        {nextEvent ? (
          <time dateTime={nextEvent.dateTime}>{segments.join(" · ")}</time>
        ) : (
          segments.join(" · ")
        )}
      </p>
    </div>
  );
}

function OtherChapters({ chapter }: { chapter: Chapter }) {
  const others = CHAPTERS.filter((entry) => entry.slug !== chapter.slug);

  if (others.length === 0) return null;

  return (
    <nav aria-label="Other chapters" className="space-y-3">
      <p className="text-sm font-medium uppercase tracking-widest text-gray-400">
        Other chapters
      </p>
      <ul className="flex flex-wrap gap-3">
        {others.map((other) => (
          <li key={other.slug}>
            <Link
              href={`/chapters/${other.slug}`}
              className="inline-block rounded-md border border-gray-700 px-4 py-2 text-base text-white transition-colors hover:border-white"
            >
              {other.city}, {other.state}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function BuildNightActions({ snapshot }: { snapshot: ChapterSnapshot }) {
  const rsvp = rsvpUrl(snapshot);

  return (
    <div className="flex flex-wrap gap-3">
      {rsvp && (
        <a
          href={rsvp}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md bg-white px-6 py-3 text-base font-medium text-black transition-colors hover:bg-gray-200"
        >
          RSVP on Meetup
        </a>
      )}
      <Link
        href="/signup"
        className={
          rsvp
            ? "rounded-md border border-gray-600 px-6 py-3 text-base font-medium text-white transition-colors hover:border-white"
            : "rounded-md bg-white px-6 py-3 text-base font-medium text-black transition-colors hover:bg-gray-200"
        }
      >
        Create a free account
      </Link>
      <a
        href={SLACK_INVITE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-md border border-gray-600 px-6 py-3 text-base font-medium text-white transition-colors hover:border-white"
      >
        Say hi on Slack
      </a>
    </div>
  );
}

function EstablishedActions({ snapshot }: { snapshot: ChapterSnapshot }) {
  return (
    <div className="flex flex-wrap gap-3">
      <a
        href={rsvpUrl(snapshot) ?? undefined}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-md bg-white px-6 py-3 text-base font-medium text-black transition-colors hover:bg-gray-200"
      >
        RSVP on Meetup
      </a>
      <Link
        href="/signup"
        className="rounded-md border border-gray-600 px-6 py-3 text-base font-medium text-white transition-colors hover:border-white"
      >
        Create a free account
      </Link>
    </div>
  );
}

export default async function ChapterPage({ params }: ChapterPageProps) {
  const chapter = requireChapter(params.slug);
  const snapshot = await getChapterSnapshot(chapter);
  const copy = chapterCopy(chapter);
  const buildNight = chapter.slug === "st-george";

  const eventPage = eventForListing(chapter.slug, snapshot.nextEvent);
  const decemberDemo = eventPage?.id === "317100731";

  return (
    <>
      <header>
        <TopNavBar />
      </header>
      <main className="min-h-screen bg-black px-4 pb-16 pt-28 text-white sm:px-6 lg:px-8">
        <div className="container mx-auto grid max-w-5xl gap-12 lg:grid-cols-[3fr_2fr] lg:items-start">
          <section aria-labelledby="chapter-heading" className="space-y-8">
            <div className="space-y-3">
              <p className="text-sm font-medium uppercase tracking-widest text-blue-400">
                Prompt Engineers AI · {chapter.city}, {chapter.state}
              </p>
              <h1
                id="chapter-heading"
                className="text-4xl font-bold sm:text-5xl"
              >
                {copy.heading}
              </h1>
            </div>

            {decemberDemo ? (
              <DecemberBuildNight />
            ) : buildNight ? (
              <BuildNightDetails snapshot={snapshot} />
            ) : (
              <p className="text-lg leading-relaxed text-gray-200">
                Event details, the group description, and RSVPs live on Meetup.
              </p>
            )}

            {decemberDemo ? (
              <Link href="/signup" className="text-blue-400 hover:underline">
                Create a free account
              </Link>
            ) : buildNight ? (
              <BuildNightActions snapshot={snapshot} />
            ) : (
              <EstablishedActions snapshot={snapshot} />
            )}

            <nav aria-label="Chapter events" className="flex flex-wrap gap-5">
              {eventPage && (
                <Link
                  href={eventPath(eventPage)}
                  className="font-medium text-blue-400 hover:underline"
                >
                  View event page
                </Link>
              )}
              <Link
                href={`/chapters/${chapter.slug}/events`}
                className="block font-medium text-blue-400 hover:underline"
              >
                Past events
              </Link>
            </nav>
            <OtherChapters chapter={chapter} />
          </section>

          <aside aria-label="Chapter details">
            <ChapterCard snapshot={snapshot} />
          </aside>
        </div>
      </main>
    </>
  );
}
