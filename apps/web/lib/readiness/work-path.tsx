import Link from "next/link";
import type { ReactNode } from "react";

/**
 * RDY-03 Work and career readiness path (#DL170). Plain pages until the Academy engine exists
 * (ACA-01). Written to the readiness content policy (docs/editorial/readiness-content-policy.md):
 * general guidance only, no scores for people or jobs, no predictions about anyone's job.
 */

export interface RetrievalQuestion {
  id: string;
  prompt: string;
  options: readonly { id: string; text: string }[];
  answer: string;
  explanation: string;
}

export interface Lesson {
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  body: ReactNode;
  questions: readonly RetrievalQuestion[];
}

function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} rel="noopener noreferrer">
      {children}
    </a>
  );
}

export const WORK_PATH: readonly Lesson[] = [
  {
    slug: "demo-or-deployment",
    title: "Demo, pilot or deployment?",
    summary: "Why a robot video is not the same as a robot at work, and how to tell the difference.",
    minutes: 5,
    body: (
      <>
        <p>
          Most robot news is about what a robot <em>can</em> do once, on camera. What matters for your work is what
          robots <em>are doing</em>, every day, for paying customers. We sort the evidence into three bands:
        </p>
        <ul>
          <li>
            <strong>Deployed:</strong> sold or in regular use. Customers rely on it for real work.
          </li>
          <li>
            <strong>Piloted:</strong> being tried in a real workplace, usually for a limited time and with the maker
            closely involved. Many pilots never become deployments.
          </li>
          <li>
            <strong>Only demonstrated:</strong> shown working in a lab, a video or an event. This says what might be
            possible, not what is happening.
          </li>
        </ul>
        <p>Questions to ask about any robot story:</p>
        <ul>
          <li>Who is paying for it, and are they using it for ordinary work?</li>
          <li>How many are in use, where, and for how long?</li>
          <li>Was a person controlling it remotely? Was the video sped up or edited?</li>
          <li>Who says so: the maker, a customer, or someone independent?</li>
        </ul>
        <p>
          Practise with real, reviewed robots in <Link href="/ready/demo-or-deployment">Demo or deployment?</Link>
        </p>
      </>
    ),
    questions: [
      {
        id: "dod-1",
        prompt: "A maker posts a video of a robot folding laundry. What band does the video alone put it in?",
        options: [
          { id: "a", text: "Deployed" },
          { id: "b", text: "Piloted" },
          { id: "c", text: "Only demonstrated" },
        ],
        answer: "c",
        explanation: "A video shows what the robot did once. Without evidence of real use, it is only demonstrated.",
      },
      {
        id: "dod-2",
        prompt: "A hospital is trying delivery robots on two wards for six months. Which band is that?",
        options: [
          { id: "a", text: "Deployed" },
          { id: "b", text: "Piloted" },
          { id: "c", text: "Only demonstrated" },
        ],
        answer: "b",
        explanation: "A time-limited trial in a real workplace is a pilot. It becomes a deployment only if it continues as normal use.",
      },
    ],
  },
  {
    slug: "reading-a-claim",
    title: "Reading a robot claim",
    summary: "How to weigh what is said about a robot: who said it, how they know, and how recently.",
    minutes: 6,
    body: (
      <>
        <p>Every claim in our profiles shows three things. Use the same questions on anything you read.</p>
        <ol>
          <li>
            <strong>Who says so?</strong> We label each claim with an evidence class: independently verified,
            manufacturer documented, research demonstrated, publicly reported, or unverified. A maker&apos;s own
            data sheet is useful, but it is the maker talking.
          </li>
          <li>
            <strong>What exactly did they say?</strong> We quote the source word for word. Watch for gaps between
            the quote and the headline: &ldquo;up to&rdquo;, &ldquo;designed to&rdquo; and &ldquo;in tests&rdquo;
            mean less than they seem.
          </li>
          <li>
            <strong>When?</strong> Robots change quickly. Check the date the evidence was last verified.
          </li>
        </ol>
        <p>
          Marketing words (&ldquo;revolutionary&rdquo;, &ldquo;human-like&rdquo;) are not evidence. A number with a
          source and a date is.
        </p>
        <p>
          See how this looks on a real profile in the <Link href="/universe">Robotics Universe</Link>, and read{" "}
          <Link href="/methods">how we check evidence</Link>.
        </p>
      </>
    ),
    questions: [
      {
        id: "claim-1",
        prompt: "A maker's website says its robot works “up to 20 hours”. What is the most accurate reading?",
        options: [
          { id: "a", text: "It works 20 hours in normal use" },
          { id: "b", text: "The maker says 20 hours is the most it can do, in conditions it chose" },
          { id: "c", text: "It has been independently tested for 20 hours" },
        ],
        answer: "b",
        explanation: "“Up to” is a maximum, and it is the maker's own documentation, not an independent test.",
      },
      {
        id: "claim-2",
        prompt: "Which tells you most about whether a claim is still true?",
        options: [
          { id: "a", text: "How many times it has been shared" },
          { id: "b", text: "The date the evidence was last checked" },
          { id: "c", text: "How confident the headline sounds" },
        ],
        answer: "b",
        explanation: "Robots change quickly, so the date the evidence was checked matters more than how widely it spread.",
      },
    ],
  },
  {
    slug: "your-work-as-tasks",
    title: "Your work as tasks",
    summary: "Robots reach tasks, not whole jobs. Look at your own work task by task.",
    minutes: 8,
    body: (
      <>
        <p>
          A job is a bundle of tasks. New technology rarely takes over a whole job at once: it changes some tasks,
          leaves others, and often creates new ones. So the useful question is not &ldquo;will a robot take my
          job?&rdquo; but &ldquo;which of my tasks could change, and which are mine to grow?&rdquo;
        </p>
        <p>Try this, on paper or in your head:</p>
        <ol>
          <li>List the five to ten tasks you spend most of your time on.</li>
          <li>
            For each, note where it happens (a predictable place, or somewhere that changes a lot), how much it
            depends on handling objects, and how much on people: judgement, care, explaining, deciding.
          </li>
          <li>
            Find the kind of work on <Link href="/ready/work">Work and career</Link> and see what robots have really
            reached there, with the evidence band.
          </li>
          <li>Mark the tasks you most enjoy and are best at. These are where to build.</li>
        </ol>
        <p>
          Skills that tend to complement machines are worth building whatever happens: working with and checking
          technology, solving problems when things go wrong, caring for and explaining to people, and organising
          work.
        </p>
        <p>
          This is a way to think, not a forecast. Nobody, including us, can tell you what will happen to your job.
          We never score jobs.
        </p>
      </>
    ),
    questions: [
      {
        id: "tasks-1",
        prompt: "What is the most useful first step in judging how robots might affect your work?",
        options: [
          { id: "a", text: "Look up a risk score for your job title" },
          { id: "b", text: "List your main tasks and look at each one" },
          { id: "c", text: "Watch the latest robot videos" },
        ],
        answer: "b",
        explanation: "Robots reach tasks, not job titles. Looking at your own tasks tells you far more than any score.",
      },
      {
        id: "tasks-2",
        prompt: "A robot in your kind of work is only demonstrated. What does that tell you about your job?",
        options: [
          { id: "a", text: "Your job will change soon" },
          { id: "b", text: "Your job is safe for good" },
          { id: "c", text: "Something is being tried; it is worth watching, not a reason to panic" },
        ],
        answer: "c",
        explanation: "A demonstration shows a possibility, not a change in workplaces. Keep an eye on whether it moves to pilots.",
      },
    ],
  },
  {
    slug: "planning-your-next-step",
    title: "Planning your next step",
    summary: "Small, practical moves you can make now, whether or not anything changes.",
    minutes: 7,
    body: (
      <>
        <p>Being ready does not mean changing career tomorrow. It means having options. A simple plan:</p>
        <ol>
          <li>
            <strong>Ask.</strong> Ask your employer, manager or union rep whether new technology is being looked at
            for your team, and what training comes with it. In the UK, if your employer plans changes to your job,
            there are rules about consultation; <Ext href="https://www.acas.org.uk">Acas</Ext> explains them.
          </li>
          <li>
            <strong>Get close to the technology.</strong> If robots or new systems arrive at work, volunteer to learn
            them. People who set up, check, fix and improve these systems are needed.
          </li>
          <li>
            <strong>Build one complementary skill.</strong> Pick one: a digital skill, a qualification in your field,
            first aid, supervising, or teaching others.
          </li>
          <li>
            <strong>Keep a record.</strong> Note what you have learned and done. It makes a CV, a pay talk or a move
            much easier.
          </li>
          <li>
            <strong>Know your nearby options.</strong> Which other kinds of work use the tasks you are good at?
          </li>
        </ol>
        <p>Review the plan every six months, or when something changes at work.</p>
      </>
    ),
    questions: [
      {
        id: "plan-1",
        prompt: "Your workplace announces a robot trial. What is a sensible first move?",
        options: [
          { id: "a", text: "Resign before it is too late" },
          { id: "b", text: "Ask what the trial involves and whether training is offered" },
          { id: "c", text: "Ignore it until it affects you" },
        ],
        answer: "b",
        explanation: "A trial is a pilot. Asking early gives you information and a chance to be involved, without overreacting.",
      },
      {
        id: "plan-2",
        prompt: "Why keep a record of what you learn?",
        options: [
          { id: "a", text: "It makes a CV, a pay conversation or a move easier" },
          { id: "b", text: "Employers must see it by law" },
          { id: "c", text: "It raises your score on this site" },
        ],
        answer: "a",
        explanation: "A record turns what you know into evidence others can see. We do not score people.",
      },
    ],
  },
  {
    slug: "training-and-support",
    title: "Where to find training and support",
    summary: "Free and trusted places to get careers advice, training and help with your rights.",
    minutes: 5,
    body: (
      <>
        <p>You do not have to work this out alone. In the UK, these services are free:</p>
        <ul>
          <li>
            <strong>Careers advice:</strong>{" "}
            <Ext href="https://nationalcareers.service.gov.uk">National Careers Service</Ext> (England),{" "}
            <Ext href="https://www.myworldofwork.co.uk">My World of Work</Ext> (Scotland),{" "}
            <Ext href="https://careerswales.gov.wales">Careers Wales</Ext> and{" "}
            <Ext href="https://www.nidirect.gov.uk/campaigns/careers">nidirect careers</Ext> (Northern Ireland). They
            can help you plan, find courses and check what funding you can get.
          </li>
          <li>
            <strong>Your rights at work:</strong> <Ext href="https://www.acas.org.uk">Acas</Ext> gives free, impartial
            advice on employment rights and changes at work.
          </li>
          <li>
            <strong>Unions:</strong> a union can represent you when work changes. The{" "}
            <Ext href="https://www.tuc.org.uk">TUC</Ext> can help you find the right one.
          </li>
          <li>
            <strong>Your employer:</strong> ask about training budgets, apprenticeships and time for learning.
          </li>
        </ul>
        <p>
          Outside the UK, ask your national public employment or careers service. This page is general information,
          not advice for your situation.
        </p>
      </>
    ),
    questions: [
      {
        id: "support-1",
        prompt: "In the UK, where can you get free, impartial advice about your rights when your job changes?",
        options: [
          { id: "a", text: "Acas" },
          { id: "b", text: "The robot's maker" },
          { id: "c", text: "Social media" },
        ],
        answer: "a",
        explanation: "Acas gives free, impartial advice on employment rights. A maker is not impartial.",
      },
      {
        id: "support-2",
        prompt: "You live in Scotland and want help planning a career move. Where could you start?",
        options: [
          { id: "a", text: "Careers Wales" },
          { id: "b", text: "My World of Work" },
          { id: "c", text: "Nowhere: careers help is only for students" },
        ],
        answer: "b",
        explanation: "My World of Work is Scotland's free careers service, and it is for adults too.",
      },
    ],
  },
];

export function findLesson(slug: string): { lesson: Lesson; index: number } | null {
  const index = WORK_PATH.findIndex((l) => l.slug === slug);
  const lesson = WORK_PATH[index];
  return lesson ? { lesson, index } : null;
}
