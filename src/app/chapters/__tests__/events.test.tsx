import { readFileSync } from "fs";
import { render, screen, within } from "@testing-library/react";
import { vi } from "vitest";
import PastEvents from "../[slug]/events/page";
import EventPage from "../[slug]/events/[eventId]/page";
import { parseNextEvent } from "@/lib/meetup";

vi.mock("@/components/nav/TopNavBar", () => ({ default: () => null }));

const params = { slug: "st-george", eventId: "317100731" };
const beforeEnd = new Date("2026-12-15T20:59:59-07:00");
const atEnd = new Date("2026-12-15T21:00:00-07:00");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(beforeEnd);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("moves the event into the archive at its end time even if Meetup is unavailable", async () => {
  const { unmount } = render(await PastEvents({ params }));
  expect(screen.queryByRole("link", { name: /Align Agents/ })).toBeNull();
  unmount();
  vi.setSystemTime(atEnd);
  render(await PastEvents({ params }));
  const events = within(screen.getByRole("list")).getAllByRole("link");
  expect(events).toHaveLength(3);
  expect(events[0]).toHaveAttribute(
    "href",
    "/chapters/st-george/events/317100731",
  );
  expect(events[1]).toHaveTextContent("Nov 17");
  expect(events[2]).toHaveTextContent("Oct 20");
});

it("retains the workshop and removes the RSVP after the event", () => {
  vi.setSystemTime(atEnd);
  render(<EventPage params={params} />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "How to Align Agents With Your Objectives",
  );
  expect(screen.getByText("AGENTS.md")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "RSVP on Meetup" })).toBeNull();
  expect(
    screen.getByRole("link", { name: "Original Meetup listing" }),
  ).toHaveAttribute("href", expect.stringContaining(params.eventId));
  expect(() => EventPage({ params: { ...params, slug: "plano" } })).toThrow(
    /NEXT_NOT_FOUND/,
  );
});

it("skips an expired listing in a cached feed and features the next upcoming event", () => {
  const fixture = readFileSync(
    "src/lib/__tests__/fixtures/meetup-group-st-george.html",
    "utf8",
  );
  const data = JSON.parse(
    fixture.match(
      /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]+?)<\/script>/,
    )![1],
  );
  const records = data.props.pageProps.__APOLLO_STATE__;
  const group = records["Group:900000001"];
  const active = Object.keys(group).find(
    (key) => key.startsWith("events(") && key.includes('"ACTIVE"'),
  )!;
  group[active].edges.push({ node: { __ref: "Event:2" } });
  records["Event:2"] = {
    ...records["Event:900000101"],
    title: "January event",
    dateTime: "2027-01-19T18:00:00-07:00",
    eventUrl: "https://www.meetup.com/example/events/2/",
  };
  const html = `<script id="__NEXT_DATA__">${JSON.stringify(data)}</script>`;
  expect(parseNextEvent(html)?.title).toBe("January event");
  expect(parseNextEvent(html, Date.parse("2027-02-01T00:00:00Z"))).toBeNull();
});
