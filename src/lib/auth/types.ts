export type ExperienceLevel = "novice" | "intermediate" | "veteran";

export type PublicUser = {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  experienceLevel: ExperienceLevel | null;
};
