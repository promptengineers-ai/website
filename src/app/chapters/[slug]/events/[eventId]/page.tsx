import Link from "next/link";
import { notFound } from "next/navigation";
import TopNavBar from "@/components/nav/TopNavBar";
import DecemberBuildNight from "@/components/chapters/DecemberBuildNight";
import { getChapter } from "@/config/chapters";
import { CHAPTER_EVENTS, eventPath } from "@/config/chapter-events";
import { formatEventDateTime } from "@/lib/meetup";

export const revalidate = 0;

type Props = { params: { slug: string; eventId: string } };

function getEvent({ params }: Props) {
  const event = CHAPTER_EVENTS.find(
    (entry) => entry.chapter === params.slug && entry.id === params.eventId,
  );
  if (!event) notFound();
  return event;
}

export function generateMetadata(props: Props) {
  const event = getEvent(props);
  return {
    title: event.title,
    description: event.description,
    alternates: { canonical: `https://promptengineers.ai${eventPath(event)}` },
  };
}

export default function EventPage(props: Props) {
  const event = getEvent(props);
  const chapter = getChapter(event.chapter);
  if (!chapter) notFound();
  const past = Date.parse(event.endsAt) <= Date.now();
  const meetupUrl = `${chapter.meetupUrl}events/${event.id}/`;
  return (
    <>
      <TopNavBar />
      <main className="min-h-screen bg-black px-4 pb-16 pt-28 text-white sm:px-6">
        <div className="mx-auto max-w-3xl space-y-8">
          <nav
            aria-label="Event navigation"
            className="flex flex-wrap gap-5 text-blue-400"
          >
            <Link
              href={`/chapters/${chapter.slug}`}
              className="hover:underline"
            >
              {chapter.city} chapter
            </Link>
            <Link
              href={`/chapters/${chapter.slug}/events`}
              className="hover:underline"
            >
              Past events
            </Link>
          </nav>
          {past && (
            <p className="text-sm font-medium uppercase tracking-wide text-gray-400">
              Past event
            </p>
          )}
          {event.id === "317100731" ? (
            <DecemberBuildNight standalone past={past} />
          ) : (
            <article className="space-y-4">
              <h1 className="text-4xl font-bold">{event.title}</h1>
              <p className="text-gray-300">
                <time dateTime={event.startsAt}>
                  {formatEventDateTime(event.startsAt)} ·{" "}
                  {event.startsAt.slice(0, 4)}
                </time>
                {" · "}
                {event.venue}
              </p>
              <p className="text-lg">{event.description}</p>
            </article>
          )}
          {!!event.resources?.length && (
            <section aria-label="Event materials" className="space-y-3">
              <h2 className="text-2xl font-semibold">Event materials</h2>
              <ul>
                {event.resources.map((resource) => (
                  <li key={resource.href}>
                    <a href={resource.href} className="text-blue-400 underline">
                      {resource.title}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(past || event.id !== "317100731") && (
            <a className="block text-blue-400 hover:underline" href={meetupUrl}>
              {past ? "Original Meetup listing" : "RSVP on Meetup"}
            </a>
          )}
        </div>
      </main>
    </>
  );
}
