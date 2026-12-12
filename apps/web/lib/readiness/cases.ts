/**
 * RDY-07 readiness case studies (#DL170; B§10.1). Fictional, general scenarios: no real people,
 * employers or incidents. Written to the readiness content policy: protective only, no scores
 * for people or jobs, urgency in proportion to the evidence. Each choice gets rubric feedback
 * (strong / partly / risky) and the reader sees a debrief; nothing is stored or scored.
 *
 * These are the public cases. Home and personal safety, and Conflict and security, cases are
 * signed-in early access (readiness content policy §9): their text is not in this repository
 * but in the database, imported by editors (lib/readiness/members.ts).
 */

export type ChoiceQuality = "strong" | "partial" | "risky";

export const QUALITY_TEXT: Record<ChoiceQuality, string> = {
  strong: "Strong choice",
  partial: "Partly there",
  risky: "Risky choice",
};

export interface CaseOption {
  id: string;
  text: string;
  quality: ChoiceQuality;
  feedback: string;
}

export interface CaseStep {
  id: string;
  situation: readonly string[];
  question: string;
  options: readonly CaseOption[];
}

export type CaseArea = "work" | "home" | "conflict";

export const AREA_TEXT: Record<CaseArea, string> = {
  work: "Work and career",
  home: "Home and personal safety",
  conflict: "Conflict and security",
};

export interface ReadinessCase {
  slug: string;
  area: CaseArea;
  title: string;
  summary: string;
  role: string;
  minutes: number;
  steps: readonly CaseStep[];
  debrief: readonly string[];
  links: readonly { href: string; label: string }[];
}

export const READINESS_CASES: readonly ReadinessCase[] = [
  {
    slug: "employer-pilots-warehouse-robots",
    area: "work",
    title: "Your employer pilots warehouse robots",
    summary: "A six-week robot trial at your warehouse. Three decisions, from the announcement to the outcome.",
    role: "You pick and pack orders at a large distribution warehouse. You have worked there for four years.",
    minutes: 8,
    steps: [
      {
        id: "announcement",
        situation: [
          "At the morning briefing, your manager announces a six-week trial: small mobile robots will bring shelves of stock to picking stations, so pickers walk less.",
          "In the break room, a colleague says: \"That's it, we'll all be gone by summer.\"",
        ],
        question: "What do you do first?",
        options: [
          {
            id: "ask",
            text: "Ask your manager or union rep what the trial will measure, how long it runs, and what it means for roles and training.",
            quality: "strong",
            feedback:
              "A trial is a pilot, not a deployment: many pilots change or stop. Asking early gets you facts instead of rumours, and shows you want to be involved.",
          },
          {
            id: "leave",
            text: "Start applying for other jobs straight away.",
            quality: "risky",
            feedback:
              "Leaving on the strength of a pilot could cost you a job you like, with no evidence yet about what will change. It is reasonable to know your options, but find out the facts first.",
          },
          {
            id: "wait",
            text: "Say nothing and wait to see what happens.",
            quality: "partial",
            feedback:
              "Staying calm is right: a pilot is not a decision. But waiting silently means others decide what you hear. A few questions now cost nothing.",
          },
        ],
      },
      {
        id: "trial",
        situation: [
          "The trial starts. The robots bring shelves to your station, so you walk far less and pick more. Sometimes a robot stops and someone has to clear the problem and restart it.",
          "Your supervisor asks for volunteers to be trained as \"robot champions\" who look after the robots on each shift.",
        ],
        question: "What do you do?",
        options: [
          {
            id: "volunteer",
            text: "Volunteer to be trained as a robot champion.",
            quality: "strong",
            feedback:
              "Getting close to the technology is one of the best moves you can make. People who set up, check and fix new systems are needed, and the skill goes with you if you move.",
          },
          {
            id: "avoid",
            text: "Keep your head down and leave the robots to others.",
            quality: "partial",
            feedback:
              "Nothing wrong with that, but you miss a free chance to learn a skill that complements the robots rather than competing with them.",
          },
          {
            id: "slow",
            text: "Quietly work slower near the robots so the trial looks bad.",
            quality: "risky",
            feedback:
              "This could be treated as misconduct, and it could make the aisles less safe for everyone. If you have a real concern, such as safety where people and robots share space, raise it through your rep or the safety process.",
          },
        ],
      },
      {
        id: "outcome",
        situation: [
          "After six weeks, the company says the robots will be rolled out across the site over the next year. It expects to need fewer pickers, and offers training for technician roles and moves to other departments.",
        ],
        question: "What do you do next?",
        options: [
          {
            id: "plan",
            text: "Ask for the details in writing, talk to your union rep or Acas about the consultation and your options, and apply for the training.",
            quality: "strong",
            feedback:
              "Now there is evidence of a real change, so it is time to act. In the UK, employers have to consult staff before some changes, such as redundancies; Acas explains when. Knowing your rights and taking up training keeps your options open.",
          },
          {
            id: "accept",
            text: "Accept whatever you are offered without asking questions.",
            quality: "partial",
            feedback:
              "The offer may be fine, but you will not know unless you ask what each option means for pay, hours and security, and what your rights are.",
          },
          {
            id: "giveup",
            text: "Decide nothing can be done and stop trying.",
            quality: "risky",
            feedback:
              "There is a year, training on offer and advice available for free. Change at work is hard, but you have more options than it first seems.",
          },
        ],
      },
    ],
    debrief: [
      "A pilot is a question, not an answer. The right response to a pilot is to ask; the right response to a deployment is to plan.",
      "Getting close to the technology, as a robot champion or a technician, builds skills that complement robots.",
      "Raise real concerns, such as safety, through your rep and the proper process. Sabotage puts people at risk.",
      "Free help exists: your union, Acas and careers services.",
    ],
    links: [
      { href: "/ready/work/path/planning-your-next-step", label: "Lesson: Planning your next step" },
      { href: "/ready/work/path/training-and-support", label: "Lesson: Where to find training and support" },
      { href: "/ready/work#warehousing_logistics", label: "What robots have reached in warehousing" },
    ],
  },
  {
    slug: "viral-robot-video",
    area: "work",
    title: "A viral robot video",
    summary: "A clip says a robot has replaced a whole kitchen team. Three decisions about what to believe and share.",
    role: "You are scrolling on your phone. A friend of yours works as a cook in a busy restaurant.",
    minutes: 6,
    steps: [
      {
        id: "first-look",
        situation: [
          "A clip with millions of views shows a humanoid robot cooking a full meal. The caption says: \"This robot just replaced an entire kitchen team.\"",
        ],
        question: "What is your first move?",
        options: [
          {
            id: "share",
            text: "Share it in the group chat with your friends who work in kitchens.",
            quality: "risky",
            feedback:
              "Sharing before checking can spread fear based on a claim nobody has checked. The caption may not be what the video shows.",
          },
          {
            id: "source",
            text: "Look for who made the clip and find the original, usually from the maker.",
            quality: "strong",
            feedback:
              "The original source usually says much more than a re-post: when it was filmed, how, and what the robot actually did.",
          },
          {
            id: "scroll",
            text: "Scroll past and forget about it.",
            quality: "partial",
            feedback: "Not sharing is good. But clips like this shape what people believe, so knowing how to check one is worth it.",
          },
        ],
      },
      {
        id: "original",
        situation: [
          "You find the maker's original video. In small print, it says the robot was \"teleoperated\" for some steps, and the clip is played at twice normal speed. It was filmed in the maker's test kitchen.",
        ],
        question: "What does this tell you?",
        options: [
          {
            id: "demo",
            text: "It is a demonstration: partly remotely controlled, sped up and in a test kitchen. It shows what might be possible, not robots at work in restaurants.",
            quality: "strong",
            feedback:
              "Exactly. A person controlling it remotely, a sped-up clip and a test setting are three signs of a demonstration. None of them is evidence of deployment.",
          },
          {
            id: "fake",
            text: "It is fake: robots cannot cook at all.",
            quality: "partial",
            feedback:
              "It is not fake: it shows a real robot doing real steps, with help. Dismissing everything is as unreliable as believing everything.",
          },
          {
            id: "proof",
            text: "It still proves robots have replaced kitchen staff.",
            quality: "risky",
            feedback: "One demonstration in a test kitchen proves nothing about real restaurants. Look for evidence of deployment: customers, numbers, time in use.",
          },
        ],
      },
      {
        id: "friend",
        situation: ["Your friend the cook messages you: \"Saw that video. Should I be worried?\""],
        question: "What do you say?",
        options: [
          {
            id: "explain",
            text: "Explain it was a demonstration, suggest looking at what robots have really reached in their kind of work, and thinking about their own tasks.",
            quality: "strong",
            feedback:
              "Calm and useful: you separate the demo from real use, point to evidence, and help them look at their own tasks rather than the headline.",
          },
          {
            id: "retrain",
            text: "Tell them to retrain for something else right now.",
            quality: "risky",
            feedback: "That is a big decision to base on one sped-up demonstration. Urgency should match the evidence.",
          },
          {
            id: "never",
            text: "Tell them robots will never be able to cook, so not to think about it.",
            quality: "partial",
            feedback:
              "Reassuring, but nobody knows that. Better to say what the evidence shows today and suggest keeping an eye on it.",
          },
        ],
      },
    ],
    debrief: [
      "Go to the original source before you believe or share a robot clip.",
      "Remote control, speeded-up footage and test settings are signs of a demonstration.",
      "Neither panic nor dismissal: say what the evidence shows today.",
      "Help others look at their tasks and at evidence of real use, not at headlines.",
    ],
    links: [
      { href: "/ready/demo-or-deployment", label: "Practise: Demo or deployment?" },
      { href: "/ready/work/path/demo-or-deployment", label: "Lesson: Demo, pilot or deployment?" },
      { href: "/ready/work/path/reading-a-claim", label: "Lesson: Reading a robot claim" },
    ],
  },
];

export function findCase(slug: string): ReadinessCase | null {
  return READINESS_CASES.find((c) => c.slug === slug) ?? null;
}
