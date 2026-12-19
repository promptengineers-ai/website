import { describe, it, expect } from "vitest";
import {
  isAllowedSocialDomain,
  validateRequiredSocialLinks,
  REQUIRED_SOCIAL_LINK_ERROR,
} from "../social-links";

describe("isAllowedSocialDomain", () => {
  it("accepts LinkedIn URLs", () => {
    expect(
      isAllowedSocialDomain("https://www.linkedin.com/in/jane-doe", "linkedin"),
    ).toBe(true);
    expect(
      isAllowedSocialDomain("https://linkedin.com/in/jane-doe", "linkedin"),
    ).toBe(true);
    expect(
      isAllowedSocialDomain("https://uk.linkedin.com/in/jane-doe", "linkedin"),
    ).toBe(true);
  });

  it("rejects non-LinkedIn URLs for linkedin", () => {
    expect(
      isAllowedSocialDomain("https://notlinkedin.com/in/jane", "linkedin"),
    ).toBe(false);
    expect(isAllowedSocialDomain("https://example.com", "linkedin")).toBe(
      false,
    );
    expect(
      isAllowedSocialDomain("javascript:alert(1)", "linkedin"),
    ).toBe(false);
  });

  it("accepts x.com and twitter.com URLs for twitter", () => {
    expect(isAllowedSocialDomain("https://x.com/janedoe", "twitter")).toBe(
      true,
    );
    expect(isAllowedSocialDomain("https://www.x.com/janedoe", "twitter")).toBe(
      true,
    );
    expect(
      isAllowedSocialDomain("https://twitter.com/janedoe", "twitter"),
    ).toBe(true);
    expect(
      isAllowedSocialDomain("https://www.twitter.com/janedoe", "twitter"),
    ).toBe(true);
  });

  it("rejects non-X/Twitter URLs for twitter", () => {
    expect(isAllowedSocialDomain("https://myx.com/janedoe", "twitter")).toBe(
      false,
    );
    expect(
      isAllowedSocialDomain("https://instagram.com/janedoe", "twitter"),
    ).toBe(false);
  });

  it("accepts instagram.com URLs for instagram", () => {
    expect(
      isAllowedSocialDomain("https://www.instagram.com/janedoe", "instagram"),
    ).toBe(true);
    expect(
      isAllowedSocialDomain("https://instagram.com/janedoe", "instagram"),
    ).toBe(true);
  });

  it("rejects non-Instagram URLs for instagram", () => {
    expect(
      isAllowedSocialDomain("https://fakeinstagram.com/janedoe", "instagram"),
    ).toBe(false);
    expect(
      isAllowedSocialDomain("https://x.com/janedoe", "instagram"),
    ).toBe(false);
  });
});

describe("validateRequiredSocialLinks", () => {
  it("requires at least one LinkedIn, X, or Instagram link when requireAtLeastOne is true", () => {
    expect(
      validateRequiredSocialLinks({}, { requireAtLeastOne: true }),
    ).toBe(REQUIRED_SOCIAL_LINK_ERROR);
    expect(
      validateRequiredSocialLinks(undefined, { requireAtLeastOne: true }),
    ).toBe(REQUIRED_SOCIAL_LINK_ERROR);
  });

  it("passes on creation when any one of LinkedIn, X, or Instagram is valid", () => {
    expect(
      validateRequiredSocialLinks(
        { linkedin: "https://www.linkedin.com/in/jane" },
        { requireAtLeastOne: true },
      ),
    ).toBeNull();
    expect(
      validateRequiredSocialLinks(
        { twitter: "https://x.com/jane" },
        { requireAtLeastOne: true },
      ),
    ).toBeNull();
    expect(
      validateRequiredSocialLinks(
        { instagram: "https://www.instagram.com/jane" },
        { requireAtLeastOne: true },
      ),
    ).toBeNull();
  });

  it("allows empty social links on update when requireAtLeastOne is false", () => {
    expect(
      validateRequiredSocialLinks({}, { requireAtLeastOne: false }),
    ).toBeNull();
  });

  it("rejects wrong-domain URLs even on update", () => {
    expect(
      validateRequiredSocialLinks(
        { linkedin: "https://example.com/jane" },
        { requireAtLeastOne: false },
      ),
    ).toMatch(/linkedin\.com/);
    expect(
      validateRequiredSocialLinks(
        { twitter: "https://example.com/jane" },
        { requireAtLeastOne: false },
      ),
    ).toMatch(/x\.com/);
    expect(
      validateRequiredSocialLinks(
        { instagram: "https://example.com/jane" },
        { requireAtLeastOne: false },
      ),
    ).toMatch(/instagram\.com/);
  });
});
