import type { MeetupEvent } from "@/types";

export type ChapterEvent = {
  chapter: string;
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  venue: string;
  description: string;
  resources?: { title: string; href: string }[];
};

// Site-owned event pages keep their URL and materials after the Meetup rolls over.
export const CHAPTER_EVENTS: ChapterEvent[] = [
  {
    chapter: "st-george",
    id: "316774614",
    title: "AI Community Kickoff + Build Night",
    startsAt: "2026-10-20T18:00:00-06:00",
    endsAt: "2026-10-20T21:00:00-06:00",
    venue: "Atwood Innovation Plaza at UT",
    description:
      "The St. George chapter kickoff brought local builders together to work on AI projects and meet other students, entrepreneurs, and professionals.",
  },
  {
    chapter: "st-george",
    id: "317100722",
    title: "St. George AI Build Night",
    startsAt: "2026-11-17T18:00:00-07:00",
    endsAt: "2026-11-17T21:00:00-07:00",
    venue: "Atwood Innovation Plaza at UT",
    description:
      "A night for local AI project demos, questions, feedback, and networking.",
  },
  {
    chapter: "st-george",
    id: "317100731",
    title: "How to Align Agents With Your Objectives",
    startsAt: "2026-12-15T18:00:00-07:00",
    endsAt: "2026-12-15T21:00:00-07:00",
    venue: "Atwood Innovation Plaza · Room 164",
    description:
      "A live Grok Bot workshop on turning your goals and definition of done into reusable agent instructions.",
  },
  {
    chapter: "st-george",
    id: "317100739",
    title: "St. George AI Build Night",
    startsAt: "2027-01-19T18:00:00-07:00",
    endsAt: "2027-01-19T21:00:00-07:00",
    venue: "Atwood Innovation Plaza at UT",
    description:
      "Bring an AI project for demos and feedback, or join the community for Q&A and networking.",
  },
];

export function eventPath(event: ChapterEvent) {
  return `/chapters/${event.chapter}/events/${event.id}`;
}

export function eventForListing(chapter: string, listing?: MeetupEvent | null) {
  const id = listing?.url.match(/\/events\/(\d+)\/?(?:[?#].*)?$/)?.[1];
  return CHAPTER_EVENTS.find(
    (event) => event.chapter === chapter && event.id === id,
  );
}
