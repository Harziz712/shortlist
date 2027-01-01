import type { Profile, Track } from "@landoro/core";

export const blankProfile: Profile = {
  name: "", email: "", phone: "", city: "", country: { code: "", name: "" }, timeZone: "UTC", links: [], yearsExperience: 0,
  availability: "", summary: "", skills: [], experience: [], projects: [], education: [], certifications: [],
};
export const blankTrack = (): Track => ({ id: crypto.randomUUID(), name: "", titles: [], summary: "", minScore: 50, enabled: true });
