import type { Chat, Message, Project } from "../lib/data";

const DAY = 86400000;

export const SEED_PROJECTS = (now = Date.now()): Project[] => [
  {
    id: "p-lisbon", name: "Lisbon trip", color: "#0285ff", icon: "folder", createdAt: now - 12 * DAY,
    sources: [
      { id: "ps1", name: "Flight-confirmation.pdf", kind: "pdf", size: 184320 },
      { id: "ps2", name: "Lisbon-restaurant-shortlist.docx", kind: "doc", size: 48210 },
    ],
  },
  {
    id: "p-thesis", name: "Thesis: urban heat", color: "#10a37f", icon: "folder", createdAt: now - 40 * DAY,
    sources: [
      { id: "pt1", name: "Heat-island-literature-notes.docx", kind: "doc", size: 96340 },
      { id: "pt2", name: "Station-temperatures-2020-2025.csv", kind: "sheet", size: 412800 },
    ],
  },
  {
    id: "p-coffee", name: "Coffee cart side hustle", color: "#ff8a00", icon: "folder", createdAt: now - 25 * DAY,
    sources: [
      { id: "pc1", name: "Cart-startup-costs.csv", kind: "sheet", size: 7340 },
      { id: "pc2", name: "Permit-checklist.pdf", kind: "pdf", size: 129800 },
    ],
  },
];

export function buildSeed() {
  return { chats: [] as Chat[], messages: {} as Record<string, Message[]>, projects: SEED_PROJECTS(), memories: [] };
}
