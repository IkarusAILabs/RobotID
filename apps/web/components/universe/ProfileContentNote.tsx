import { ContentNote } from "@platform/ui";
import Link from "next/link";
import { ContentNoteLine } from "../ContentNoteLine";
import { SupportNote } from "../SupportNote";
import { secondaryButton } from "../ui-classes";

/**
 * STU-11, DS-08: what a reader is told before a profile that mentions something distressing, with
 * a real choice. The page starts with it, before the robot's summary and claims. A reader can have
 * it folded to one line (PRF-03).
 */
export function ProfileContentNote({ name, note }: { name: string; note: string }) {
  return (
    <div className="mb-8 max-w-prose" data-testid="profile-content-note">
      <div className="note-full">
        <ContentNote title={`About this page on ${name}`} topic={note}>
          <a href="#profile-title" className={secondaryButton}>
            Read the profile
          </a>
          <Link href="/universe" className={secondaryButton}>
            Skip: choose another robot
          </Link>
        </ContentNote>
      </div>
      <ContentNoteLine>
        <p>{note}</p>
      </ContentNoteLine>
      <SupportNote />
    </div>
  );
}
