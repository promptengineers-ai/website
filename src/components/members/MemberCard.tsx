import Image from "next/image";
import Link from "next/link";
import { chapterLabel } from "@/config/chapters";
import {
  FaBriefcase,
  FaMapMarkerAlt,
  FaUserFriends,
  FaUsers,
  FaLink,
} from "react-icons/fa";

type MemberCardProps = {
  member: {
    _id: string;
    userId: string;
    name: string;
    avatarUrl?: string;
    seeking: string | string[];
    chapters?: string[];
    background?: string;
  };
};

const HTML_ENTITIES: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&apos;": "'",
  "&rsquo;": "’",
  "&lsquo;": "‘",
  "&rdquo;": "”",
  "&ldquo;": "“",
  "&mdash;": "—",
  "&ndash;": "–",
};

export function formatBioPreview(html: string, maxLength = 150): string {
  const withSpaces = html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&[a-z0-9#]+;/gi, (entity) => {
      const lower = entity.toLowerCase();
      return HTML_ENTITIES[lower] ?? entity;
    })
    .replace(/\s+/g, " ")
    .trim();

  if (withSpaces.length <= maxLength) {
    return withSpaces;
  }
  return `${withSpaces.substring(0, maxLength).trimEnd()}...`;
}

export default function MemberCard({ member }: MemberCardProps) {
  const getSeekingIcon = (seeking: string) => {
    switch (seeking) {
      case "work":
        return <FaBriefcase className="h-3 w-3" />;
      case "hiring":
        return <FaUsers className="h-3 w-3" />;
      case "networking":
        return <FaUserFriends className="h-3 w-3" />;
      default:
        return <FaLink className="h-3 w-3" />;
    }
  };

  const getSeekingLabel = (seeking: string) => {
    switch (seeking) {
      case "work":
        return "Seeking Work";
      case "hiring":
        return "Hiring";
      case "networking":
        return "Networking";
      default:
        return seeking.charAt(0).toUpperCase() + seeking.slice(1);
    }
  };

  // Extract location from background if possible (simple heuristic)
  // Or just display "Member"
  // For now, let's just show seeking tags.

  const seekingArray = Array.isArray(member.seeking)
    ? member.seeking
    : [member.seeking];

  return (
    <Link href={`/members/${member.userId}`} className="block h-full">
      <div className="group h-full overflow-hidden rounded-lg border border-gray-800 bg-gray-900 transition-all hover:border-blue-500 hover:shadow-lg">
        <div className="p-6">
          <div className="flex items-center gap-4">
            <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-full border-2 border-gray-700 bg-gray-800">
              {member.avatarUrl ? (
                <Image
                  src={member.avatarUrl}
                  alt={member.name}
                  fill
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-gray-500">
                  <span className="text-xl font-bold">
                    {member.name.charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-semibold text-white group-hover:text-blue-400">
                {member.name}
              </h3>
            </div>
          </div>

          {member.chapters && member.chapters.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {member.chapters.map((slug) => (
                <span
                  key={slug}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gray-800 px-2.5 py-0.5 text-xs font-medium text-gray-300"
                >
                  <FaMapMarkerAlt className="h-3 w-3" />
                  {chapterLabel(slug)}
                </span>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {seekingArray.map((s) => (
              <span
                key={s}
                className="inline-flex items-center gap-1.5 rounded-full bg-blue-900/30 px-2.5 py-0.5 text-xs font-medium text-blue-200"
              >
                {getSeekingIcon(s)}
                {getSeekingLabel(s)}
              </span>
            ))}
          </div>

          {member.background && formatBioPreview(member.background) && (
            <p className="mt-4 line-clamp-3 text-sm text-gray-400">
              {formatBioPreview(member.background)}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}
