import { BriefcaseBusiness, Cpu, TrendingUp, UsersRound } from "lucide-react";

export type Theme = "AI & Technology" | "Leadership" | "Career Growth" | "Workplace Insights";
export type Format = "Video" | "Article";
export type Story = {
  id: number | string;
  title: string;
  excerpt: string;
  theme: Theme;
  format: Format;
  length: string;
  date: string;
  art: string;
  tag: string;
  body: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  thumbnailPath?: string;
};

export const themes: {
  name: Theme;
  description: string;
  icon: typeof Cpu;
  count: string;
  art: string;
}[] = [
  {
    name: "AI & Technology",
    description: "Make sense of the tools changing the way we work.",
    icon: Cpu,
    count: "01",
    art: "art-orbit",
  },
  {
    name: "Leadership",
    description: "Lead with more clarity, trust and intention.",
    icon: UsersRound,
    count: "02",
    art: "art-leadership",
  },
  {
    name: "Career Growth",
    description: "Build a career that moves in the direction you choose.",
    icon: TrendingUp,
    count: "03",
    art: "art-growth",
  },
  {
    name: "Workplace Insights",
    description: "Small shifts that make work better for everyone.",
    icon: BriefcaseBusiness,
    count: "04",
    art: "art-workplace",
  },
];

export const seedStories: Story[] = [
  {
    id: 1,
    title: "The AI skill nobody puts on their résumé",
    excerpt: "It isn't knowing every tool. It's knowing how to ask a better question.",
    theme: "AI & Technology",
    format: "Video",
    length: "2 min",
    date: "Dec 18, 2025",
    art: "art-orbit",
    tag: "A better way to work",
    body: "The most useful AI skill is not memorizing a list of tools. It is being able to describe the problem clearly: what you know, what you need, and what a good answer would look like. Start there, then let the tool help you get to the next question.",
  },
  {
    id: 2,
    title: "Good managers make the next step obvious",
    excerpt: "A practical way to replace vague feedback with a conversation people can act on.",
    theme: "Leadership",
    format: "Article",
    length: "5 min read",
    date: "Dec 16, 2025",
    art: "art-leadership",
    tag: "Lead with clarity",
    body: "Clear feedback does not have to be complicated. Describe what you noticed, explain why it mattered, and agree on one next step together. The aim is not to have the perfect words; it is to make the path forward visible, specific and shared.",
  },
  {
    id: 3,
    title: "A career plan for people who hate career plans",
    excerpt: "Trade the five-year map for a handful of useful, low-pressure experiments.",
    theme: "Career Growth",
    format: "Video",
    length: "3 min",
    date: "Dec 12, 2025",
    art: "art-growth",
    tag: "Make your next move",
    body: "You do not need to predict exactly where you will be in five years. Pick a direction that feels interesting, find a small way to try it, and notice what you learn. A few thoughtful experiments can tell you more than a perfect plan ever could.",
  },
  {
    id: 4,
    title: "The meeting after the meeting is the real problem",
    excerpt: "When decisions happen in the hallway, trust and momentum quietly disappear.",
    theme: "Workplace Insights",
    format: "Article",
    length: "4 min read",
    date: "Dec 09, 2025",
    art: "art-workplace",
    tag: "Better work, together",
    body: "If the real decision happens after the meeting, the meeting is not doing its job. Make room for dissent before you close, name who owns the next step, and write down what was decided. Shared context is not admin: it is how teams move together.",
  },
  {
    id: 5,
    title: "What to automate — and what to keep human",
    excerpt: "A quick filter for deciding where AI helps and where your judgment matters most.",
    theme: "AI & Technology",
    format: "Article",
    length: "6 min read",
    date: "Dec 05, 2025",
    art: "art-tech",
    tag: "Use AI thoughtfully",
    body: "A good first candidate for automation is repetitive work with a clear definition of done. A poor candidate is work where context, empathy or accountability are the point. Try automating a small, reversible task, then review the result before you scale it.",
  },
  {
    id: 6,
    title: "How the best teams disagree without getting stuck",
    excerpt: "Healthy disagreement is a team skill, not a personality trait.",
    theme: "Leadership",
    format: "Video",
    length: "2 min",
    date: "Dec 02, 2025",
    art: "art-team",
    tag: "Make room for ideas",
    body: "Teams work through disagreement when it is safe to challenge an idea and clear how a decision gets made. Separate exploring options from choosing one. Invite the strongest counterargument, decide who owns the call, then commit as a team.",
  },
];
