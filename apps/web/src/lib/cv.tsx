import "server-only";
import path from "node:path";
import { Document, Font, Link, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Draft, Experience, Profile } from "@shortlist/core";
import { ROOT } from "./env";

// Noto Sans covers names with marks such as ẹ, ọ and ṣ, which the PDF built-in fonts drop.
const font = (file: string) => path.join(ROOT, "node_modules/@expo-google-fonts/noto-sans", file);
Font.register({ family: "Noto", fonts: [
  { src: font("400Regular/NotoSans_400Regular.ttf"), fontWeight: 400 },
  { src: font("700Bold/NotoSans_700Bold.ttf"), fontWeight: 700 },
] });
Font.registerHyphenationCallback((word) => [word]);

const s = StyleSheet.create({
  page: { fontFamily: "Noto", fontSize: 10, lineHeight: 1.4, color: "#1a1a1a", paddingVertical: 42, paddingHorizontal: 48 },
  name: { fontSize: 19, fontWeight: 700, lineHeight: 1.2, marginBottom: 3 },
  h: { fontSize: 11.5, fontWeight: 700, color: "#1d4f91", marginTop: 11, marginBottom: 3 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12, marginTop: 5 },
  bold: { fontWeight: 700 },
  bullet: { flexDirection: "row", marginTop: 2 },
  dot: { width: 11 },
  link: { color: "#1d4f91", textDecoration: "none" },
});

function Role({ role }: { role: Experience }) {
  return (
    <View>
      <View style={s.row} minPresenceAhead={40}>
        <Text style={{ flex: 1 }}><Text style={s.bold}>{role.title}</Text>{role.company ? `, ${role.company}` : ""}</Text>
        <Text>{role.dates}</Text>
      </View>
      {role.bullets.map((b) => (
        <View key={b.id} style={s.bullet} wrap={false}>
          <Text style={s.dot}>•</Text>
          <Text style={{ flex: 1 }}>{b.label ? <Text style={s.bold}>{b.label}: </Text> : null}{b.text}</Text>
        </View>
      ))}
    </View>
  );
}

/** Single column, real text, plain headings: the layout applicant-tracking systems read most reliably. */
export function renderCv(profile: Profile, draft: Draft): Promise<Buffer> {
  return renderToBuffer(
    <Document title={`${profile.name} CV`} author={profile.name}>
      <Page size="A4" style={s.page}>
        <Text style={s.name}>{profile.name}</Text>
        <Text>{[`${profile.city}, ${profile.country.name}`, profile.phone, profile.email].filter(Boolean).join("  |  ")}</Text>
        {profile.links.length > 0 && (
          <Text>{profile.links.map((l, i) => <Text key={l.url}>{i ? "  |  " : ""}<Link src={l.url} style={s.link}>{l.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</Link></Text>)}</Text>
        )}
        <Text style={s.h}>Summary</Text>
        <Text>{draft.summary}</Text>
        <Text style={s.h}>Skills</Text>
        {draft.skills.filter((g) => g.items.length).map((g) => <Text key={g.group}><Text style={s.bold}>{g.group}: </Text>{g.items.join(", ")}</Text>)}
        {draft.experience.length > 0 && <Text style={s.h} minPresenceAhead={60}>Experience</Text>}
        {draft.experience.map((e) => <Role key={e.id} role={e} />)}
        {draft.projects.length > 0 && <Text style={s.h} minPresenceAhead={60}>Projects</Text>}
        {draft.projects.map((e) => <Role key={e.id} role={e} />)}
        {profile.education.length > 0 && <Text style={s.h} minPresenceAhead={30}>Education</Text>}
        {profile.education.map((e) => <Text key={e}>{e}</Text>)}
        {profile.certifications.length > 0 && <Text style={s.h} minPresenceAhead={30}>Certifications</Text>}
        {profile.certifications.map((e) => <Text key={e}>{e}</Text>)}
      </Page>
    </Document>,
  );
}
