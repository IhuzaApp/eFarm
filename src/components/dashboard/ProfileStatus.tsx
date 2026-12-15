import { CheckCircle2, Circle, Hourglass } from "lucide-react";
import { TabLink } from "@/components/dashboard/Tabs";
import type { CompletionItem, Profile } from "@/lib/profile";

const link = "font-semibold text-primary-700 underline underline-offset-2 hover:text-primary-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded";

function VerificationNotice({ status }: { status: string }) {
  if (status === "verified") return null;
  const copy =
    status === "rejected"
      ? { title: "Your seller profile was not approved.", text: "Check your details and documents, then upload them again. The eFarm support team will look at them again." }
      : status === "suspended"
        ? { title: "Your seller account is suspended.", text: "Contact the eFarm support team to find out why and how to have it restored." }
        : { title: "Your seller profile is waiting for verification.", text: "Upload your documents so the eFarm support team can check it. Listings go live once you are verified." };
  return (
    <div role="status" className="flex gap-3 rounded-3xl bg-amber-50 p-5 text-amber-900">
      <Hourglass className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <p className="text-sm">
        <strong>{copy.title}</strong> {copy.text}{" "}
        {status === "pending" && <TabLink to="documents" className={link}>Upload documents</TabLink>}
      </p>
    </div>
  );
}

/** Shows how complete the profile is and what is still missing, plus the seller's verification status. */
export default function ProfileStatus({ profile, completion }: { profile: Profile; completion: { items: CompletionItem[]; percent: number } }) {
  const missing = completion.items.filter((i) => !i.done);
  return (
    <>
      {profile.seller && <VerificationNotice status={profile.seller.status} />}
      <section aria-label="Profile completion" className="rounded-3xl bg-white p-5 shadow-soft">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-bold">{missing.length === 0 ? "Your profile is complete" : `Your profile is ${completion.percent}% complete`}</h2>
          <span className="text-sm font-semibold text-primary-700">{completion.percent}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="Profile completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={completion.percent}
          className="mt-3 h-2.5 overflow-hidden rounded-full bg-neutral-100"
        >
          <div className="h-full rounded-full bg-primary-600 transition-[width]" style={{ width: `${completion.percent}%` }} />
        </div>
        {missing.length > 0 ? (
          <>
            <p className="mt-3 text-sm text-neutral-600">Complete your profile to 100%. Still to do:</p>
            <ul className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
              {missing.map((i) => (
                <li key={i.id} className="flex items-center gap-2 text-sm">
                  <Circle className="h-4 w-4 shrink-0 text-neutral-300" aria-hidden />
                  <TabLink to={i.tab} className={`${link} text-left`}>{i.todo}</TabLink>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-3 flex items-center gap-2 text-sm text-primary-700"><CheckCircle2 className="h-4 w-4" aria-hidden /> Everything is filled in.</p>
        )}
      </section>
    </>
  );
}
