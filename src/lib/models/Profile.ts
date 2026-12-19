import { ObjectId, type Document, type WithId } from "mongodb";
import { getDb, getGridFSBucket } from "../mongodb";
import type { UserProfile } from "@/types";

export const PROFILES_COLLECTION = "profiles";

export async function createProfileIndexes() {
  const db = await getDb();
  const collection = db.collection(PROFILES_COLLECTION);

  await collection.createIndex({ userId: 1 }, { unique: true });
  await collection.createIndex({ isPublic: 1, chapters: 1 });
}

export async function createProfile(data: {
  userId: string;
  links?: {
    linkedin?: string;
    github?: string;
    twitter?: string;
    instagram?: string;
    portfolio?: string;
    meetup?: string;
    other?: string;
  };
  background?: string;
  seeking?: "work" | "hiring" | "networking" | "other";
  chapters?: string[];
  resumeVisibleToMembers?: boolean;
  isPublic?: boolean;
  avatarUrl?: string;
  badges?: string[];
  skillBackground?: string;
  aiExperience?: string;
}): Promise<UserProfile> {
  const db = await getDb();
  const collection = db.collection(PROFILES_COLLECTION);

  const now = new Date();
  const profile = {
    userId: new ObjectId(data.userId),
    links: data.links || {},
    background: data.background || "",
    seeking: data.seeking || "networking",
    chapters: data.chapters || [],
    resumeVisibleToMembers: data.resumeVisibleToMembers || false,
    isPublic: data.isPublic || false,
    avatarUrl: data.avatarUrl || "",
    badges: data.badges || [],
    skillBackground: data.skillBackground || "",
    aiExperience: data.aiExperience || "",
    createdAt: now,
    updatedAt: now,
  };

  const result = await collection.insertOne(profile);

  return {
    _id: result.insertedId.toString(),
    userId: data.userId,
    links: profile.links,
    background: profile.background,
    seeking: profile.seeking,
    chapters: profile.chapters,
    resumeVisibleToMembers: profile.resumeVisibleToMembers,
    isPublic: profile.isPublic,
    avatarUrl: profile.avatarUrl,
    badges: profile.badges,
    skillBackground: profile.skillBackground,
    aiExperience: profile.aiExperience,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

export async function getProfileByUserId(
  userId: string,
): Promise<UserProfile | null> {
  const db = await getDb();
  const collection = db.collection(PROFILES_COLLECTION);

  const profile = await collection.findOne({ userId: new ObjectId(userId) });

  if (!profile) return null;

  return toUserProfile(profile);
}

export async function getProfileByResumeId(
  resumeId: string,
): Promise<UserProfile | null> {
  if (!ObjectId.isValid(resumeId)) return null;
  const db = await getDb();
  const collection = db.collection(PROFILES_COLLECTION);

  const profile = await collection.findOne({
    resumeId: new ObjectId(resumeId),
  });

  if (!profile) return null;

  return toUserProfile(profile);
}

function toUserProfile(profile: WithId<Document>): UserProfile {
  return {
    _id: profile._id.toString(),
    userId: profile.userId.toString(),
    links: profile.links || {},
    background: profile.background || "",
    seeking: profile.seeking || "networking",
    resumeId: profile.resumeId?.toString(),
    resumeVisibleToMembers: profile.resumeVisibleToMembers === true,
    chapters: profile.chapters || [],
    isPublic: profile.isPublic || false,
    avatarUrl: profile.avatarUrl || "",
    badges: profile.badges || [],
    skillBackground: profile.skillBackground || "",
    aiExperience: profile.aiExperience || "",
    createdAt: new Date(profile.createdAt),
    updatedAt: new Date(profile.updatedAt),
  };
}

export async function getProfilesByUserIds(
  userIds: string[],
): Promise<Map<string, UserProfile>> {
  if (userIds.length === 0) return new Map();
  const db = await getDb();
  const collection = db.collection(PROFILES_COLLECTION);

  const objectIds = userIds.map((id) => new ObjectId(id));
  const docs = await collection.find({ userId: { $in: objectIds } }).toArray();

  const map = new Map<string, UserProfile>();
  for (const doc of docs) {
    const userId = doc.userId.toString();
    map.set(userId, {
      _id: doc._id.toString(),
      userId,
      links: doc.links || {},
      background: doc.background || "",
      seeking: doc.seeking || "networking",
      resumeId: doc.resumeId?.toString(),
      resumeVisibleToMembers: doc.resumeVisibleToMembers === true,
      chapters: doc.chapters || [],
      isPublic: doc.isPublic || false,
      avatarUrl: doc.avatarUrl || "",
      badges: doc.badges || [],
      skillBackground: doc.skillBackground || "",
      aiExperience: doc.aiExperience || "",
      createdAt: new Date(doc.createdAt),
      updatedAt: new Date(doc.updatedAt),
    });
  }
  return map;
}

export async function updateProfile(
  userId: string,
  data: {
    links?: {
      linkedin?: string;
      github?: string;
      twitter?: string;
      instagram?: string;
      portfolio?: string;
      meetup?: string;
      other?: string;
    };
    background?: string;
    seeking?: "work" | "hiring" | "networking" | "other";
    chapters?: string[];
    resumeId?: string;
    resumeVisibleToMembers?: boolean;
    isPublic?: boolean;
    avatarUrl?: string;
    badges?: string[];
    skillBackground?: string;
    aiExperience?: string;
  },
): Promise<UserProfile | null> {
  const db = await getDb();
  const collection = db.collection(PROFILES_COLLECTION);

  const updateData: Record<string, unknown> = {
    updatedAt: new Date(),
  };

  if (data.links !== undefined) updateData.links = data.links;
  if (data.background !== undefined) updateData.background = data.background;
  if (data.seeking !== undefined) updateData.seeking = data.seeking;
  if (data.chapters !== undefined) updateData.chapters = data.chapters;
  if (data.resumeVisibleToMembers !== undefined)
    updateData.resumeVisibleToMembers = data.resumeVisibleToMembers;
  if (data.isPublic !== undefined) updateData.isPublic = data.isPublic;
  if (data.avatarUrl !== undefined) updateData.avatarUrl = data.avatarUrl;
  if (data.badges !== undefined) updateData.badges = data.badges;
  if (data.skillBackground !== undefined)
    updateData.skillBackground = data.skillBackground;
  if (data.aiExperience !== undefined)
    updateData.aiExperience = data.aiExperience;
  if (data.resumeId !== undefined) {
    updateData.resumeId = data.resumeId ? new ObjectId(data.resumeId) : null;
  }

  const result = await collection.findOneAndUpdate(
    { userId: new ObjectId(userId) },
    { $set: updateData },
    { returnDocument: "after" },
  );

  if (!result) return null;

  return {
    _id: result._id.toString(),
    userId: result.userId.toString(),
    links: result.links || {},
    background: result.background || "",
    seeking: result.seeking || "networking",
    resumeId: result.resumeId?.toString(),
    resumeVisibleToMembers: result.resumeVisibleToMembers === true,
    chapters: result.chapters || [],
    isPublic: result.isPublic || false,
    avatarUrl: result.avatarUrl || "",
    badges: result.badges || [],
    skillBackground: result.skillBackground || "",
    aiExperience: result.aiExperience || "",
    createdAt: new Date(result.createdAt),
    updatedAt: new Date(result.updatedAt),
  };
}

export async function clearResume(userId: string): Promise<void> {
  const db = await getDb();
  const collection = db.collection(PROFILES_COLLECTION);

  await collection.updateOne(
    { userId: new ObjectId(userId) },
    {
      $unset: { resumeId: "" },
      $set: { resumeVisibleToMembers: false, updatedAt: new Date() },
    },
  );
}

export async function deleteProfile(userId: string): Promise<boolean> {
  const db = await getDb();
  const collection = db.collection(PROFILES_COLLECTION);

  const result = await collection.deleteOne({ userId: new ObjectId(userId) });

  return result.deletedCount > 0;
}

const AVATAR_URL_PATTERN = /\/api\/avatars\/([a-f0-9]{24})/;

async function deleteGridFSFileIfPresent(
  bucketName: "avatars" | "resumes",
  id: string,
): Promise<void> {
  const bucket = await getGridFSBucket(bucketName);
  try {
    await bucket.delete(new ObjectId(id));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/not found/i.test(message)) throw error;
  }
}

export async function deleteProfileFiles(userId: string): Promise<void> {
  const profile = await getProfileByUserId(userId);
  if (!profile) return;

  const avatarId = profile.avatarUrl?.match(AVATAR_URL_PATTERN)?.[1];
  if (avatarId) await deleteGridFSFileIfPresent("avatars", avatarId);
  if (profile.resumeId)
    await deleteGridFSFileIfPresent("resumes", profile.resumeId);
}
