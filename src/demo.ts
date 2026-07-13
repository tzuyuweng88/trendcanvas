import type { LegacyProjectState } from "./types";

export const demoLegacyProject: LegacyProjectState = {
  mode: "demo",
  name: "P00 Demo Study",
  transcripts: [
    { id: "P00-demo.md", filename: "P00-demo.md", title: "P00 Demo Interview", extension: ".md", path: "transcripts/P00-demo.md", content: "Interviewer: This is a fully synthetic demo interview. Can you describe how you organize notes for a fictional community workshop?\n\nP00 Demo: I keep sticky notes, screenshots, and reminders in different places. The hardest part is turning scattered moments into a clear story.\n\nInterviewer: What helps you make sense of the material?\n\nP00 Demo: I look for repeated moments. When several people describe the same friction in different words, I start to treat it as a possible pattern.\n\nInterviewer: What do you want from an analysis tool?\n\nP00 Demo: I want the tool to help me connect exact quotes to my interpretations without hiding the original evidence." },
    { id: "P01-demo.txt", filename: "P01-demo.txt", title: "P01 Demo Field Note", extension: ".txt", path: "transcripts/P01-demo.txt", content: "Researcher note: This is fictional sample fieldwork text.\n\nP01 Demo describes a pretend design critique where three students used different labels for the same workflow problem.\n\nThe researcher writes that the issue may be less about labels and more about how people recover context after interruptions." },
  ],
  observations: [
    { id: "A0001", author: "TY", transcriptId: "P00-demo.md", transcriptTitle: "P00 Demo Interview", selectedText: "The hardest part is turning scattered moments into a clear story.", note: "The participant frames qualitative analysis as a transformation from fragments into an argument.", tags: ["sensemaking", "workflow"], trend: "Researchers turn fragments into evidence-backed claims", createdAt: "2026-07-09T00:00:00.000Z" },
  ],
};
