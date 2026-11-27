"use client";

import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Badge, Button, Input, Label, Panel } from "@/components/ui/primitives";
import { CountryPicker } from "@/components/visitor/CountryPicker";
import { ProfileSelector } from "@/components/visitor/ProfileSelector";
import { getCountryName, getProfileLabel, PROFILES } from "@/lib/options";
import type { CompanionRecord, ProfileId } from "@/lib/types";
import { cn } from "@/lib/utils";

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `otsm-grp-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

const STEP_LABELS = [
  "Représentant",
  "Nombre",
  "Accompagnateurs",
  "Résumé",
];

export function GroupWizard() {
  const router = useRouter();
  const [idempotencyKey] = React.useState(generateIdempotencyKey);
  const [step, setStep] = React.useState<1 | 2 | 3 | 4>(1);

  // Step 1 — Représentant
  const [fullName, setFullName] = React.useState("");
  const [country, setCountry] = React.useState("MG");
  const [profile, setProfile] = React.useState<ProfileId | "">("");
  const [showOptional, setShowOptional] = React.useState(false);
  const [organization, setOrganization] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [step1Errors, setStep1Errors] = React.useState<{
    fullName?: string;
    country?: string;
    profile?: string;
  }>({});

  // Step 2 — Nombre d'accompagnateurs
  const [companionsCount, setCompanionsCount] = React.useState<number>(1);
  const [moreThanTen, setMoreThanTen] = React.useState(false);
  const [customCountInput, setCustomCountInput] = React.useState("11");
  const [step2Error, setStep2Error] = React.useState<string | null>(null);

  // Step 3 — Accompagnateurs
  const [sameProfile, setSameProfile] = React.useState<boolean | null>(null);
  const [commonProfile, setCommonProfile] = React.useState<ProfileId | "">("");
  const [companions, setCompanions] = React.useState<CompanionRecord[]>([
    { fullName: "", profile: "" },
  ]);
  const [showAllRows, setShowAllRows] = React.useState(false);

  // Step 4 — Résumé & soumission
  const [marketingConsent, setMarketingConsent] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  // Synchronize companions array length whenever companionsCount changes
  React.useEffect(() => {
    setCompanions((prev) => {
      const next: CompanionRecord[] = [];
      for (let i = 0; i < companionsCount; i++) {
        next.push(
          prev[i] ?? {
            fullName: "",
            profile: sameProfile === true ? commonProfile : "",
          },
        );
      }
      return next;
    });
  }, [companionsCount, sameProfile, commonProfile]);

  function handleSelectPresetCount(n: number) {
    setMoreThanTen(false);
    setCompanionsCount(n);
    setStep2Error(null);
  }

  function handleSelectMoreThanTen() {
    setMoreThanTen(true);
    const parsed = Number.parseInt(customCountInput, 10);
    if (Number.isFinite(parsed) && parsed >= 11) {
      setCompanionsCount(parsed);
    } else {
      setCustomCountInput("11");
      setCompanionsCount(11);
    }
    setStep2Error(null);
  }

  function handleCustomCountChange(val: string) {
    setCustomCountInput(val);
    const parsed = Number.parseInt(val, 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 500) {
      setCompanionsCount(parsed);
      setStep2Error(null);
    }
  }

  function handleNextFromStep1() {
    const errs: typeof step1Errors = {};
    if (fullName.trim().length < 2) {
      errs.fullName = "Veuillez saisir le nom et prénom du représentant.";
    }
    if (!country) {
      errs.country = "Veuillez sélectionner un pays.";
    }
    if (!profile) {
      errs.profile = "Veuillez choisir un profil.";
    }
    if (Object.keys(errs).length > 0) {
      setStep1Errors(errs);
      return;
    }
    setStep1Errors({});
    setStep(2);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleNextFromStep2() {
    if (!Number.isFinite(companionsCount) || companionsCount < 1 || companionsCount > 500) {
      setStep2Error("Veuillez indiquer un nombre d'accompagnateurs entre 1 et 500.");
      return;
    }
    setStep2Error(null);
    setStep(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSelectSameProfile(isSame: boolean) {
    setSameProfile(isSame);
    if (isSame && !commonProfile && profile) {
      setCommonProfile(profile);
      setCompanions((prev) =>
        prev.map((c) => ({ ...c, profile: profile })),
      );
    }
  }

  function handleCommonProfileChange(nextProfile: ProfileId) {
    setCommonProfile(nextProfile);
    setCompanions((prev) => prev.map((c) => ({ ...c, profile: nextProfile })));
  }

  function updateCompanion(
    index: number,
    patch: Partial<CompanionRecord>,
  ) {
    setCompanions((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      return next;
    });
  }

  async function handleFinalSubmit() {
    setSubmitError(null);
    setSubmitting(true);

    const preparedCompanions = companions.slice(0, companionsCount).map((c) => ({
      fullName: c.fullName.trim(),
      profile: sameProfile === true ? commonProfile : c.profile,
    }));

    try {
      const response = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          type: "group",
          representative: {
            fullName: fullName.trim(),
            country,
            profile,
            organization: organization.trim(),
            phone: phone.trim(),
            email: email.trim(),
          },
          companionsCount,
          companions: preparedCompanions,
          marketingConsent,
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) {
        setSubmitError(
          data?.error?.message ||
            "L'enregistrement du groupe n'a pas pu être confirmé. Vos données sont conservées, veuillez réessayer.",
        );
        setSubmitting(false);
        return;
      }

      try {
        sessionStorage.setItem(
          `otsm_confirm_${data.registrationId}`,
          JSON.stringify(data),
        );
      } catch {
        // Ignore private browsing restrictions
      }

      router.push(
        `/confirmation/${encodeURIComponent(data.registrationId)}?t=${encodeURIComponent(data.receiptToken)}`,
      );
    } catch {
      setSubmitError(
        "Connexion interrompue avec le serveur local. Vérifiez votre connexion au Wi-Fi OTSM-FOIRE-2026 et réessayez.",
      );
      setSubmitting(false);
    }
  }

  const totalPeople = 1 + companionsCount;
  const rowsLimit = showAllRows ? companionsCount : Math.min(companionsCount, 15);

  return (
    <div className="space-y-4">
      {/* Progress indicator */}
      <div className="bg-surface border border-border rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(17,18,20,0.03)]">
        <div className="flex items-center justify-between text-xs text-slate mb-2.5">
          <span className="font-bold text-brand-ink">
            Étape {step} sur 4 — {STEP_LABELS[step - 1]}
          </span>
          <span className="tabular-nums font-medium">{Math.round((step / 4) * 100)} %</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={cn(
                "h-1.5 rounded-full transition-all duration-300",
                s <= step ? "bg-brand" : "bg-border",
              )}
            />
          ))}
        </div>
      </div>

      {/* ÉTAPE 1 — REPRÉSENTANT */}
      {step === 1 && (
        <div className="space-y-4">
          <Panel className="p-4 sm:p-5 space-y-5">
            <div>
              <h1 className="text-xl font-bold text-ink">
                Informations du représentant
              </h1>
              <p className="text-sm text-slate mt-1">
                Indiquez vos coordonnées en tant que représentant du groupe.
              </p>
            </div>

            <div>
              <Label htmlFor="grp-fullname" required>
                Nom et prénom
              </Label>
              <Input
                id="grp-fullname"
                type="text"
                autoComplete="name"
                placeholder="Ex. : Jean Rakoto"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                hasError={Boolean(step1Errors.fullName)}
              />
              {step1Errors.fullName && (
                <p className="text-xs text-danger mt-1.5">
                  {step1Errors.fullName}
                </p>
              )}
            </div>

            <div>
              <Label required>Pays</Label>
              <CountryPicker
                value={country}
                onChange={setCountry}
                hasError={Boolean(step1Errors.country)}
              />
              {step1Errors.country && (
                <p className="text-xs text-danger mt-1.5">
                  {step1Errors.country}
                </p>
              )}
            </div>

            <div>
              <Label required>Profil du représentant</Label>
              <ProfileSelector value={profile} onChange={setProfile} />
              {step1Errors.profile && (
                <p className="text-xs text-danger mt-1.5">
                  {step1Errors.profile}
                </p>
              )}
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <button
              type="button"
              onClick={() => setShowOptional((v) => !v)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-ivory/60"
            >
              <div>
                <p className="text-sm font-semibold text-ink">
                  Coordonnées complémentaires (facultatif)
                </p>
                <p className="text-xs text-slate">
                  Organisation, téléphone ou e-mail
                </p>
              </div>
              {showOptional ? (
                <ChevronUp className="w-4 h-4 text-slate" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate" />
              )}
            </button>

            {showOptional && (
              <div className="px-4 pb-4 pt-2 border-t border-border space-y-4">
                <div>
                  <Label htmlFor="grp-org">Organisation / Établissement</Label>
                  <Input
                    id="grp-org"
                    type="text"
                    placeholder="Ex. : Association des guides"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="grp-phone">Téléphone</Label>
                  <Input
                    id="grp-phone"
                    type="tel"
                    placeholder="Ex. : 034 00 000 00"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="grp-email">E-mail</Label>
                  <Input
                    id="grp-email"
                    type="email"
                    placeholder="Ex. : contact@exemple.mg"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>
            )}
          </Panel>

          <Button
            type="button"
            size="lg"
            onClick={handleNextFromStep1}
            className="w-full"
          >
            <span>Continuer</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      )}

      {/* ÉTAPE 2 — NOMBRE D'ACCOMPAGNATEURS */}
      {step === 2 && (
        <div className="space-y-4">
          <Panel className="p-4 sm:p-5 space-y-5">
            <div>
              <h1 className="text-xl font-bold text-ink">
                Combien de personnes vous accompagnent ?
              </h1>
              <p className="text-sm text-slate mt-1">
                Sélectionnez le nombre d&apos;accompagnateurs,{" "}
                <strong className="text-ink">représentant non compris</strong>.
              </p>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                const active = !moreThanTen && companionsCount === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handleSelectPresetCount(num)}
                    className={cn(
                      "min-h-12 rounded-lg border text-base font-bold tabular-nums transition-colors cursor-pointer",
                      active
                        ? "bg-brand text-obsidian border-brand font-bold shadow-[0_2px_6px_rgba(230,132,21,0.2)]"
                        : "bg-surface text-ink border-border hover:border-brand/60",
                    )}
                  >
                    {num}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSelectMoreThanTen}
              className={cn(
                "w-full min-h-12 rounded-xl border px-4 text-sm font-semibold transition-all duration-150 cursor-pointer",
                moreThanTen
                  ? "bg-brand text-obsidian border-brand shadow-[0_2px_6px_rgba(230,132,21,0.2)]"
                  : "bg-surface text-ink border-border hover:border-brand/60",
              )}
            >
              Plus de 10 accompagnateurs
            </button>

            {moreThanTen && (
              <div className="p-3.5 rounded-xl bg-ivory border border-border">
                <Label htmlFor="custom-companions-count" required>
                  Nombre exact d&apos;accompagnateurs
                </Label>
                <Input
                  id="custom-companions-count"
                  type="number"
                  min={1}
                  max={500}
                  inputMode="numeric"
                  value={customCountInput}
                  onChange={(e) => handleCustomCountChange(e.target.value)}
                />
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-brand-tint border border-brand/25 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm text-ink font-medium">
                <Users className="w-4 h-4 text-brand" />
                <span>Total du groupe déclaré</span>
              </div>
              <span className="text-base font-bold text-brand-ink tabular-nums">
                {totalPeople} personnes
              </span>
            </div>

            {step2Error && (
              <p className="text-xs text-danger">{step2Error}</p>
            )}
          </Panel>

          <div className="flex gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setStep(1)}
              className="shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Retour</span>
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={handleNextFromStep2}
              className="flex-1"
            >
              <span>Continuer</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ÉTAPE 3 — ACCOMPAGNATEURS */}
      {step === 3 && (
        <div className="space-y-4">
          <Panel className="p-4 sm:p-5 space-y-4">
            <div>
              <h1 className="text-xl font-bold text-ink">
                Accompagnateurs ({companionsCount})
              </h1>
              <p className="text-sm text-slate mt-1">
                Les noms sont facultatifs. Vous pouvez aussi valider directement
                le nombre de personnes.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Tous les accompagnateurs ont-ils le même profil ?</Label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSelectSameProfile(true)}
                  className={cn(
                    "min-h-11 rounded-xl border text-sm font-semibold transition-all duration-150 cursor-pointer flex items-center justify-center gap-2",
                    sameProfile === true
                      ? "bg-brand-tint border-[1.5px] border-brand text-ink"
                      : "bg-surface border-border text-ink hover:border-brand/50",
                  )}
                >
                  {sameProfile === true && <Check className="w-4 h-4 text-brand" />}
                  <span>Oui</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSameProfile(false)}
                  className={cn(
                    "min-h-11 rounded-xl border text-sm font-semibold transition-all duration-150 cursor-pointer flex items-center justify-center gap-2",
                    sameProfile === false
                      ? "bg-brand-tint border-[1.5px] border-brand text-ink"
                      : "bg-surface border-border text-ink hover:border-brand/50",
                  )}
                >
                  {sameProfile === false && <Check className="w-4 h-4 text-brand" />}
                  <span>Non</span>
                </button>
              </div>
            </div>

            {sameProfile === true && (
              <div className="pt-2 border-t border-border space-y-2.5">
                <Label>Profil commun des accompagnateurs (facultatif)</Label>
                <ProfileSelector
                  value={commonProfile}
                  onChange={handleCommonProfileChange}
                  compact
                />
              </div>
            )}

            <div className="pt-2 border-t border-border space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-ink">
                  Liste des accompagnateurs (facultatif)
                </p>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="text-xs font-semibold text-forest hover:underline cursor-pointer"
                >
                  Passer au résumé
                </button>
              </div>

              <div className="space-y-2.5">
                {companions.slice(0, rowsLimit).map((comp, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-ivory border border-border space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate tabular-nums">
                        Accompagnateur {idx + 1}
                      </span>
                      {sameProfile === true && commonProfile && (
                        <Badge variant="forest">
                          {getProfileLabel(commonProfile)}
                        </Badge>
                      )}
                    </div>

                    <Input
                      type="text"
                      placeholder="Nom et prénom (facultatif)"
                      value={comp.fullName}
                      onChange={(e) =>
                        updateCompanion(idx, { fullName: e.target.value })
                      }
                      className="h-10 text-sm"
                    />

                    {sameProfile !== true && (
                      <select
                        value={comp.profile}
                        onChange={(e) =>
                          updateCompanion(idx, {
                            profile: e.target.value as ProfileId | "",
                          })
                        }
                        aria-label={`Profil de l'accompagnateur ${idx + 1}`}
                        className="w-full h-10 px-3 rounded-lg bg-surface border border-border text-sm text-ink focus:outline-none focus:border-forest"
                      >
                        <option value="">Profil (facultatif)</option>
                        {PROFILES.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
              </div>

              {companionsCount > 15 && !showAllRows && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAllRows(true)}
                  className="w-full"
                >
                  Afficher les {companionsCount - 15} lignes suivantes
                </Button>
              )}
            </div>
          </Panel>

          <div className="flex gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setStep(2)}
              className="shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Retour</span>
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={() => {
                setStep(4);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="flex-1"
            >
              <span>Voir le résumé</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* ÉTAPE 4 — RÉSUMÉ */}
      {step === 4 && (
        <div className="space-y-4">
          <Panel className="p-4 sm:p-5 space-y-4">
            <div>
              <h1 className="text-xl font-bold text-ink">
                Résumé de votre inscription
              </h1>
              <p className="text-sm text-slate mt-1">
                Vérifiez les informations avant de confirmer.
              </p>
            </div>

            <dl className="divide-y divide-border text-sm border border-border rounded-lg bg-ivory/60">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate">Représentant</dt>
                <dd className="font-semibold text-ink text-right">{fullName}</dd>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate">Pays</dt>
                <dd className="font-medium text-ink text-right">
                  {getCountryName(country)}
                </dd>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate">Profil</dt>
                <dd className="font-medium text-ink text-right">
                  {profile ? getProfileLabel(profile) : ""}
                </dd>
              </div>
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate">Accompagnateurs</dt>
                <dd className="font-semibold text-ink tabular-nums">
                  {companionsCount}
                </dd>
              </div>
              <div className="px-3.5 py-3 flex items-center justify-between gap-4 bg-brand-tint">
                <dt className="font-semibold text-ink">Total déclaré</dt>
                <dd className="text-base font-bold text-brand-ink tabular-nums">
                  {totalPeople} personnes
                </dd>
              </div>
            </dl>

            <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
                className="mt-1 w-4 h-4 accent-brand rounded border-border"
              />
              <span className="text-xs text-slate leading-relaxed">
                J&apos;accepte de recevoir occasionnellement des informations
                touristiques de l&apos;Office du Tourisme de Sainte-Marie
                (facultatif).
              </span>
            </label>
          </Panel>

          {submitError && (
            <div
              role="alert"
              className="p-3.5 rounded-[10px] border border-danger/40 bg-[#FCEEEE] text-danger text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="flex gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={submitting}
              onClick={() => setStep(3)}
              className="shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Modifier</span>
            </Button>
            <Button
              type="button"
              size="lg"
              disabled={submitting}
              onClick={handleFinalSubmit}
              className="flex-1"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Enregistrement...</span>
                </>
              ) : (
                <span>Confirmer mon inscription</span>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
