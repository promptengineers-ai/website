import { describe, it, expect } from "vitest";
import { formatBioPreview } from "../MemberCard";

describe("formatBioPreview", () => {
  it("separates paragraphs and decodes HTML entities", () => {
    const html =
      "<p>AI&nbsp;Engineer &amp; Builder.</p><p>Working on LLMs &rsquo;26.</p>";
    expect(formatBioPreview(html)).toBe(
      "AI Engineer & Builder. Working on LLMs ’26.",
    );
  });

  it("does not append ellipsis when plain text is under the limit despite long HTML", () => {
    const html =
      "<p><strong><em>Short</em></strong> <span>bio</span> <u>with</u> <a>lots of markup tags</a></p>".repeat(
        2,
      );
    const result = formatBioPreview(html, 150);
    expect(result.endsWith("...")).toBe(false);
    expect(result).toBe(
      "Short bio with lots of markup tags Short bio with lots of markup tags",
    );
  });

  it("truncates long plain text cleanly with ellipsis", () => {
    const html = `<p>${"word ".repeat(50)}</p>`;
    const result = formatBioPreview(html, 150);
    expect(result.endsWith("...")).toBe(true);
    expect(result.length).toBeLessThanOrEqual(153);
  });
});
