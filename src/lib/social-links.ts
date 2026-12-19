export type RequiredSocialPlatform = "linkedin" | "twitter" | "instagram";

export const REQUIRED_SOCIAL_LINK_ERROR =
  "Please add at least one social media link (LinkedIn, X, or Instagram) to create your profile.";

const ALLOWED_DOMAINS: Record<RequiredSocialPlatform, readonly string[]> = {
  linkedin: ["linkedin.com"],
  twitter: ["x.com", "twitter.com"],
  instagram: ["instagram.com"],
};

const PLATFORM_ERROR_MESSAGES: Record<RequiredSocialPlatform, string> = {
  linkedin: "LinkedIn URL must be a valid linkedin.com link",
  twitter: "X (Twitter) URL must be a valid x.com or twitter.com link",
  instagram: "Instagram URL must be a valid instagram.com link",
};

function matchesDomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

export function isAllowedSocialDomain(
  url: string,
  platform: RequiredSocialPlatform,
): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_DOMAINS[platform].some((domain) =>
      matchesDomain(hostname, domain),
    );
  } catch {
    return false;
  }
}

export function validateRequiredSocialLinks(
  links:
    | {
        linkedin?: string;
        twitter?: string;
        instagram?: string;
      }
    | undefined,
  options: { requireAtLeastOne: boolean },
): string | null {
  const platforms: RequiredSocialPlatform[] = [
    "linkedin",
    "twitter",
    "instagram",
  ];

  for (const platform of platforms) {
    const value = links?.[platform]?.trim();
    if (value && !isAllowedSocialDomain(value, platform)) {
      return PLATFORM_ERROR_MESSAGES[platform];
    }
  }

  if (options.requireAtLeastOne) {
    const hasOne = platforms.some((platform) => {
      const value = links?.[platform]?.trim();
      return Boolean(value && isAllowedSocialDomain(value, platform));
    });
    if (!hasOne) {
      return REQUIRED_SOCIAL_LINK_ERROR;
    }
  }

  return null;
}
