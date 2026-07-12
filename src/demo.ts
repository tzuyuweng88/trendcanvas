import type { LegacyProjectState } from "./types";

export const demoLegacyProject: LegacyProjectState = {
  mode: "demo",
  name: "Migraine Care Study",
  transcripts: [
    { id: "P1.md", filename: "P1.md", title: "P01 Interview", extension: ".md", path: "transcripts/P1.md", content: "Interviewer: Can you tell me how you know when something is wrong?\n\nP01: I always know something is wrong before the doctor tells me. They get quieter, cancel plans, and the lights have to be off.\n\nInterviewer: What do you do then?\n\nP01: I try to read the room. Sometimes they want space; other times they need me to take over everything.\n\nInterviewer: How does that affect you?\n\nP01: It is a constant balancing act. I love them, but it is exhausting sometimes." },
    { id: "P2.txt", filename: "P2.txt", title: "P02 Interview", extension: ".txt", path: "transcripts/P2.txt", content: "Interviewer: What is hardest about supporting someone with migraine?\n\nP02: Tracking medications is a big part. Timing is everything, and I carry that schedule in my head.\n\nInterviewer: What happens at appointments?\n\nP02: Appointments are rushed. They do not always take our experience seriously." },
  ],
  observations: [
    { id: "A0001", author: "TY", transcriptId: "P1.md", transcriptTitle: "P01 Interview", selectedText: "I always know something is wrong before the doctor tells me.", note: "Caregivers develop experiential knowledge before clinical confirmation.", tags: ["caregiver expertise", "anticipation"], trend: "Invisible knowledge", createdAt: "2026-07-09T00:00:00.000Z" },
  ],
};
