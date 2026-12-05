import Link from "next/link";
import { notFound } from "next/navigation";
import TopNavBar from "@/components/nav/TopNavBar";
import { getChapter } from "@/config/chapters";
import {
  CHAPTER_EVENTS,
  eventPath,
  eventForListing,
} from "@/config/chapter-events";
import { formatEventDay, getPastMeetupEvents } from "@/lib/meetup";

export const revalidate = 0;

type Props = { params: { slug: string } };

export function generateMetadata({ params }: Props) {
  return {
    title: `Past events · ${getChapter(params.slug)?.city ?? "Chapters"}`,
  };
}

export default async function PastEvents({ params }: Props) {
  const chapter = getChapter(params.slug);
  if (!chapter) notFound();

  const listings = await getPastMeetupEvents(chapter);
  const now = Date.now();
  const saved = CHAPTER_EVENTS.filter(
    (event) =>
      event.chapter === chapter.slug && Date.parse(event.endsAt) <= now,
  );
  const events = [
    ...saved.map((event) => ({
      title: event.title,
      date: event.startsAt,
      href: eventPath(event),
    })),
    ...listings
      .filter((listing) => !eventForListing(chapter.slug, listing))
      .map((listing) => ({
        title: listing.title,
        date: listing.dateTime,
        href: listing.url,
      })),
  ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  return (
    <>
      <TopNavBar />
      <main className="min-h-screen bg-black px-4 pb-16 pt-28 text-white sm:px-6">
        <div className="mx-auto max-w-3xl space-y-8">
          <Link
            href={`/chapters/${chapter.slug}`}
            className="text-blue-400 hover:underline"
          >
            {chapter.city}, {chapter.state} chapter
          </Link>
          <h1 className="text-4xl font-bold">Past events</h1>
          {events.length ? (
            <ul className="divide-y divide-white/15 border-y border-white/15">
              {events.map((event) => (
                <li key={event.href}>
                  <Link
                    href={event.href}
                    className="block space-y-1 py-5 hover:underline"
                  >
                    <time
                      dateTime={event.date}
                      className="block text-sm text-gray-400"
                    >
                      {formatEventDay(event.date)}, {event.date.slice(0, 4)}
                    </time>
                    <span className="text-xl font-semibold">{event.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-gray-300">No past events listed here yet.</p>
          )}
          <a
            href={`${chapter.meetupUrl}events/?type=past`}
            className="block text-blue-400 hover:underline"
          >
            Full event history on Meetup
          </a>
        </div>
      </main>
    </>
  );
}
