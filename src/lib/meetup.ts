import { CHAPTERS, getChapter } from "@/config/chapters";
import type { Chapter } from "@/config/chapters";
import type { ChapterSnapshot, MeetupEvent, MeetupStats } from "@/types";

const DEFAULT_CHAPTER: Chapter = getChapter("plano") ?? CHAPTERS[0];

const REVALIDATE_SECONDS = 3600;

const BROWSER_USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

export const FALLBACK_MEETUP_STATS: MeetupStats = {
  memberCount: 3983,
  pastEventCount: 27,
  averageRating: 4.67,
  ratingCount: 271,
  isFallback: true,
};

const MEMBER_COUNT = /"memberCounts":\{[^{}]*?"all":(\d+)/;
const EVENT_RATINGS =
  /"eventRatings":\{[^{}]*?"average":([\d.]+),"total":(\d+)/;
const PAST_EVENT_COUNT =
  /PAST[\s\S]{0,300}?"GroupEventConnection","totalCount":(\d+)/;
export function parseMeetupStats(html: string): MeetupStats | null {
  const members = MEMBER_COUNT.exec(html);
  const ratings = EVENT_RATINGS.exec(html);
  const events = PAST_EVENT_COUNT.exec(html);

  if (!members || !ratings || !events) return null;

  const stats: MeetupStats = {
    memberCount: Number(members[1]),
    pastEventCount: Number(events[1]),
    averageRating: Number(ratings[1]),
    ratingCount: Number(ratings[2]),
    isFallback: false,
  };

  const sane =
    Number.isFinite(stats.memberCount) &&
    stats.memberCount > 0 &&
    Number.isFinite(stats.pastEventCount) &&
    stats.pastEventCount > 0 &&
    Number.isFinite(stats.averageRating) &&
    stats.averageRating > 0 &&
    stats.averageRating <= 5;

  return sane ? stats : null;
}

type MeetupRecord = {
  __typename?: string;
  eventUrl?: string;
  title?: string;
  status?: string;
  dateTime?: string;
  endTime?: string;
};

// Read the group's event connection so recommendations for other groups never appear.
function listedEvents(html: string, status: "ACTIVE" | "PAST") {
  const script =
    /<script[^>]*\bid="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!script) return [];
  try {
    const records = JSON.parse(script[1]).props.pageProps.__APOLLO_STATE__;
    const group = Object.values(records).find(
      (value): value is Record<string, unknown> =>
        !!value &&
        typeof value === "object" &&
        "__typename" in value &&
        value.__typename === "Group",
    );
    const events: (MeetupEvent & { endTime: string })[] = [];
    for (const [key, connection] of Object.entries(group ?? {})) {
      if (!key.startsWith("events(") || !key.includes(`"${status}"`)) continue;
      const edges = (connection as { edges?: { node?: { __ref?: string } }[] })
        ?.edges;
      for (const edge of edges ?? []) {
        const record: MeetupRecord | undefined =
          records[edge.node?.__ref ?? ""];
        if (
          record?.status !== status ||
          !record.title ||
          !record.dateTime ||
          !record.eventUrl?.startsWith("https://www.meetup.com/")
        )
          continue;
        events.push({
          title: record.title,
          url: record.eventUrl,
          dateTime: record.dateTime,
          endTime: record.endTime ?? record.dateTime,
        });
      }
    }
    return events;
  } catch {
    return [];
  }
}

export function parseNextEvent(
  html: string,
  now = Date.now(),
): MeetupEvent | null {
  const next = listedEvents(html, "ACTIVE")
    .filter((event) => Date.parse(event.dateTime) > now)
    .sort((a, b) => Date.parse(a.dateTime) - Date.parse(b.dateTime))[0];
  return next
    ? { title: next.title, url: next.url, dateTime: next.dateTime }
    : null;
}

export async function getPastMeetupEvents(chapter: Chapter) {
  const html = await fetchGroupPage(`${chapter.meetupUrl}events/?type=past`);
  return html
    ? listedEvents(html, "PAST").filter(
        (event) => Date.parse(event.endTime) <= Date.now(),
      )
    : [];
}

async function fetchGroupPage(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: { "user-agent": BROWSER_USER_AGENT },
      next: { revalidate: REVALIDATE_SECONDS },
    });
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
}

export async function getMeetupStats(
  chapter: Chapter = DEFAULT_CHAPTER,
): Promise<MeetupStats> {
  const html = await fetchGroupPage(chapter.meetupUrl);
  return (html && parseMeetupStats(html)) || FALLBACK_MEETUP_STATS;
}

export async function getChapterSnapshot(
  chapter: Chapter,
): Promise<ChapterSnapshot> {
  const empty: ChapterSnapshot = { chapter, stats: null, nextEvent: null };
  if (!chapter.meetupUrl) return empty;

  const html = await fetchGroupPage(chapter.meetupUrl);
  if (!html) return empty;

  return {
    chapter,
    stats: chapter.status === "established" ? parseMeetupStats(html) : null,
    nextEvent: parseNextEvent(html),
  };
}

export function formatMemberCount(count: number): string {
  if (count < 100) return String(count);
  return `${(Math.floor(count / 100) * 100).toLocaleString("en-US")}+`;
}

export function formatEventCount(count: number): string {
  return `${count}+`;
}

export function formatRating(average: number): string {
  return `${average.toFixed(1)}/5`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const EVENT_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

export function formatEventDay(dateTime: string): string | null {
  const parts = EVENT_DATE_TIME.exec(dateTime);
  if (!parts) return null;

  const [year, month, day] = parts.slice(1, 4).map(Number);
  const weekday =
    WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];

  return `${weekday}, ${MONTHS[month - 1]} ${day}`;
}

export function formatEventDateTime(dateTime: string): string | null {
  const parts = EVENT_DATE_TIME.exec(dateTime);
  const eventDay = formatEventDay(dateTime);
  if (!parts || !eventDay) return null;

  const [hour, minute] = parts.slice(4, 6).map(Number);
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const meridiem = hour < 12 ? "AM" : "PM";
  const paddedMinute = String(minute).padStart(2, "0");

  return `${eventDay} · ${hour12}:${paddedMinute} ${meridiem}`;
}
