import type { Program, StudentProfile } from "@prisma/client";
import { saveProfile } from "@/app/actions/student";
import { SubmitButton } from "./submit-button";
import { btn } from "./ui";

const iso = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");

export function ProfileForm({
  profile,
  programs,
  next,
  submitLabel,
}: {
  profile: StudentProfile | null;
  programs: Program[];
  next: "dashboard" | "profile";
  submitLabel: string;
}) {
  return (
    <form action={saveProfile} className="space-y-8">
      <input type="hidden" name="next" value={next} />

      <fieldset className="space-y-4">
        <legend className="font-display text-xl font-semibold">Studies</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="programId" className="label">Study programme</label>
            <select id="programId" name="programId" defaultValue={profile?.programId ?? ""} className="field">
              <option value="">Select your programme (optional)</option>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>{p.name} — {p.degree}{p.ectsTotal ? ` (${p.ectsTotal} ECTS)` : ""}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="currentSemester" className="label">Current semester (number)</label>
            <input id="currentSemester" name="currentSemester" type="number" min={1} max={30} defaultValue={profile?.currentSemester ?? ""} className="field" />
          </div>
          <div>
            <label htmlFor="studyStart" className="label">Started studying</label>
            <input id="studyStart" name="studyStart" placeholder="e.g. 2024W" pattern="\d{4}[WS]" defaultValue={profile?.studyStart ?? ""} className="field" />
            <p className="hint">Year + W (winter) or S (summer)</p>
          </div>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="font-display text-xl font-semibold">Residence</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="citizenshipGroup" className="label">Citizenship</label>
            <select id="citizenshipGroup" name="citizenshipGroup" defaultValue={profile?.citizenshipGroup ?? "THIRD_COUNTRY"} className="field">
              <option value="EU">EU / EEA / Switzerland</option>
              <option value="THIRD_COUNTRY">Other country (third-country national)</option>
              <option value="UKRAINE">Ukraine</option>
            </select>
          </div>
          <div>
            <label htmlFor="citizenship" className="label">Country (optional)</label>
            <input id="citizenship" name="citizenship" maxLength={60} defaultValue={profile?.citizenship ?? ""} className="field" />
          </div>
          <div>
            <label htmlFor="residenceStatus" className="label">Residence status</label>
            <select id="residenceStatus" name="residenceStatus" defaultValue={profile?.residenceStatus ?? "UNKNOWN"} className="field">
              <option value="UNKNOWN">Not sure / prefer not to say</option>
              <option value="EU_REGISTRATION">EU citizen (registration certificate)</option>
              <option value="PERMIT_PENDING">Student permit applied for, not yet collected</option>
              <option value="STUDENT_PERMIT">I hold a student residence permit</option>
              <option value="TEMPORARY_PROTECTION">Temporary protection (Ausweis für Vertriebene)</option>
              <option value="OTHER">Other residence title</option>
            </select>
          </div>
          <div>
            <label htmlFor="permitExpiry" className="label">Permit expiry date (optional)</label>
            <input id="permitExpiry" name="permitExpiry" type="date" defaultValue={iso(profile?.permitExpiry)} className="field" />
            <p className="hint">Used only to remind you about renewal.</p>
          </div>
          <div>
            <label htmlFor="arrivedAt" className="label">Moved into your Austrian address (optional)</label>
            <input id="arrivedAt" name="arrivedAt" type="date" defaultValue={iso(profile?.arrivedAt)} className="field" />
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
          {[
            ["hasMeldezettel", "I have registered my address (Meldezettel)", profile?.hasMeldezettel],
            ["hasHealthInsurance", "I have health insurance in Austria", profile?.hasHealthInsurance],
            ["hasBankAccount", "I have an Austrian bank account", profile?.hasBankAccount],
          ].map(([name, label, checked]) => (
            <label key={String(name)} className="flex items-center gap-2">
              <input type="checkbox" name={String(name)} defaultChecked={Boolean(checked)} className="h-4 w-4" /> {String(label)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="font-display text-xl font-semibold">Work &amp; finances</legend>
        <div className="max-w-md">
          <label htmlFor="employment" className="label">Do you work?</label>
          <select id="employment" name="employment" defaultValue={profile?.employment ?? "NONE"} className="field">
            <option value="NONE">Not working</option>
            <option value="MARGINAL">Marginal job (geringfügig)</option>
            <option value="PART_TIME">Part-time employee</option>
            <option value="FULL_TIME">Full-time employee</option>
            <option value="FREELANCE">Freelance / self-employed</option>
            <option value="REMOTE_FOREIGN">Remote work for a foreign employer</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="consideringFreelance" defaultChecked={profile?.consideringFreelance} className="h-4 w-4" /> I’m considering freelancing
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="financialDifficulty" defaultChecked={profile?.financialDifficulty} className="h-4 w-4" /> I could use financial support
          </label>
        </div>
        <p className="hint">These answers only personalise your checklist and benefit suggestions. They are never shared.</p>
      </fieldset>

      <SubmitButton className={btn.primary} pendingText="Saving…">{submitLabel}</SubmitButton>
    </form>
  );
}
