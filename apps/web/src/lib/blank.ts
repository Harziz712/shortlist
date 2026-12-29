import type { Profile, Track } from "@shortlist/core";

export const blankProfile: Profile = {
  name: "", email: "", phone: "", city: "Lagos", country: { code: "NG", name: "Nigeria" }, utcOffset: 1, links: [],
  yearsExperience: 0, availability: "", summary: "", skills: [{ group: "Skills", items: [] }], experience: [], projects: [], education: [], certifications: [],
};
export const blankTrack = (): Track => ({ id: crypto.randomUUID(), name: "", titles: [], summary: "", minScore: 50, enabled: true });
