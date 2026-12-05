import Image from "next/image";

const MEETUP_RSVP = "https://bit.ly/stg-ai-dec15-meetup";
const linkStyle = "text-blue-400 underline hover:text-blue-300";

export default function DecemberBuildNight({
  standalone = false,
  past = false,
}: {
  standalone?: boolean;
  past?: boolean;
}) {
  const Heading = standalone ? "h1" : "h2";
  return (
    <article className="space-y-6 text-lg leading-relaxed text-gray-200">
      <div className="space-y-3">
        <p className="font-medium text-blue-400">
          📅 Tuesday, December 15, 2026 · 6–9 p.m. MST
        </p>
        <Heading className="text-3xl font-bold leading-tight text-white sm:text-4xl">
          {standalone ? (
            "How to Align Agents With Your Objectives"
          ) : (
            <a href={MEETUP_RSVP} className="hover:underline">
              How to Align Agents With Your Objectives
            </a>
          )}
        </Heading>
        <Image
          src="/images/st-george-december-build-night.webp"
          alt="St. George Prompt Engineers AI Community banner with a blue-eyed robot against red cliffs"
          width={1600}
          height={900}
          sizes="(min-width: 1024px) 37rem, (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)"
          priority
          className="h-auto w-full rounded-xl"
        />
        <p>
          Join us for a live Grok Bot demo. We’ll start with one shared prompt
          and show how your goals, priorities, and definition of “done” shape
          the instructions an agent follows. Bring a laptop to follow along, or
          come watch and ask questions.
        </p>
        {!past && (
          <div className="flex flex-wrap gap-3">
            <a
              href="https://www.scalestg.com/events"
              className="rounded-md bg-white px-5 py-2 font-medium text-black hover:bg-gray-200"
            >
              Find the event on Scale STG
            </a>
            <a
              href={MEETUP_RSVP}
              className="rounded-md border border-gray-600 px-5 py-2 font-medium text-white hover:border-white"
            >
              RSVP on Meetup
            </a>
          </div>
        )}
      </div>

      <section>
        <h3 className="text-xl font-semibold text-white">
          💻 Live demo and Q&amp;A · 6–7 p.m.
        </h3>
        <p>
          Watch Grok Bot ask what you want to accomplish, turn your answers into
          an <code>AGENTS.md</code> file, and test those instructions on the
          original task. An HTML spec shows the plan, with a progress bar that
          updates as tasks move to Done on the Kanban board.
        </p>
      </section>
      <section>
        <h3 className="text-xl font-semibold text-white">
          🧰 What you’ll take home
        </h3>
        <p>
          Everyone gets the same starting prompt and an example repository
          layout to try on their own. We’ll finish by saving the process as a
          reusable <code>spec</code> skill and committing it to Git so you can
          use it on your next project.
        </p>
      </section>
      <section>
        <h3 className="text-xl font-semibold text-white">
          🤝 Networking · 7–9 p.m.
        </h3>
        <p>
          Stay to meet other Southern Utah builders, compare notes, and talk
          through a workflow you’d like to try.
        </p>
      </section>
      <section>
        <h3 className="text-xl font-semibold text-white">
          📍 Atwood Innovation Plaza · Room 164
        </h3>
        <p>
          <a
            className={linkStyle}
            href="https://maps.app.goo.gl/N1rQasChkjjhhPpq5"
          >
            453 S 600 E, St. George
          </a>
        </p>
        <p>
          Park in the north lot, use the north classroom entrance, and turn
          right. Room 164 (Active Learning Lab) is just before the courtyard
          doors. Wi-Fi is UT Guest.
        </p>
      </section>
      <p>
        💬 Trying the workflow at home? Share what you built or ask a follow-up
        question in the{" "}
        <a className={linkStyle} href="https://bit.ly/stg-ai-slack">
          Prompt Engineers AI Slack
        </a>
        .
      </p>
    </article>
  );
}
