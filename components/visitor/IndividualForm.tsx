"use client";

import { AlertCircle, ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { Button, Input, Label, Panel } from "@/components/ui/primitives";
import { CountryPicker } from "@/components/visitor/CountryPicker";
import { ProfileSelector } from "@/components/visitor/ProfileSelector";
import type { ProfileId } from "@/lib/types";

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `otsm-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function IndividualForm() {
  const router = useRouter();
  const [idempotencyKey] = React.useState(generateIdempotencyKey);

  const [fullName, setFullName] = React.useState("");
  const [country, setCountry] = React.useState("MG");
  const [profile, setProfile] = React.useState<ProfileId | "">("");

  const [showOptional, setShowOptional] = React.useState(false);
  const [organization, setOrganization] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [marketingConsent, setMarketingConsent] = React.useState(false);

  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<{
    fullName?: string;
    country?: string;
    profile?: string;
  }>({});

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    const nextErrors: typeof fieldErrors = {};
    if (fullName.trim().length < 2) {
      nextErrors.fullName = "Veuillez saisir votre nom et prénom.";
    }
    if (!country) {
      nextErrors.country = "Veuillez sélectionner votre pays.";
    }
    if (!profile) {
      nextErrors.profile = "Veuillez choisir votre profil.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          type: "individual",
          representative: {
            fullName: fullName.trim(),
            country,
            profile,
            organization: organization.trim(),
            phone: phone.trim(),
            email: email.trim(),
          },
          companionsCount: 0,
          companions: [],
          marketingConsent,
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success) {
        setErrorMessage(
          data?.error?.message ||
            "L'enregistrement n'a pas pu être confirmé par le serveur. Vos informations ont été conservées, veuillez réessayer.",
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
        // Ignore storage quota errors on private browsing
      }

      router.push(
        `/confirmation/${encodeURIComponent(data.registrationId)}?t=${encodeURIComponent(data.receiptToken)}`,
      );
    } catch {
      setErrorMessage(
        "Connexion interrompue avec le serveur du stand. Vérifiez que vous êtes bien connecté au Wi-Fi OTSM-FOIRE-2026 et réessayez.",
      );
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <Panel className="p-4 sm:p-5 space-y-5">
        <div>
          <h1 className="text-xl font-bold text-ink">Visite individuelle</h1>
          <p className="text-sm text-slate mt-1">
            3 informations suffisent pour enregistrer votre passage.
          </p>
        </div>

        <div>
          <Label htmlFor="ind-fullname" required>
            Nom et prénom
          </Label>
          <Input
            id="ind-fullname"
            type="text"
            autoComplete="name"
            placeholder="Ex. : Jean Rakoto"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            hasError={Boolean(fieldErrors.fullName)}
          />
          {fieldErrors.fullName && (
            <p className="text-xs text-danger mt-1.5">{fieldErrors.fullName}</p>
          )}
        </div>

        <div>
          <Label required>Pays</Label>
          <CountryPicker
            value={country}
            onChange={setCountry}
            hasError={Boolean(fieldErrors.country)}
          />
          {fieldErrors.country && (
            <p className="text-xs text-danger mt-1.5">{fieldErrors.country}</p>
          )}
        </div>

        <div>
          <Label required>Profil</Label>
          <ProfileSelector value={profile} onChange={setProfile} />
          {fieldErrors.profile && (
            <p className="text-xs text-danger mt-1.5">{fieldErrors.profile}</p>
          )}
        </div>
      </Panel>

      <Panel className="overflow-hidden">
        <button
          type="button"
          onClick={() => setShowOptional((v) => !v)}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left cursor-pointer hover:bg-ivory/60 transition-colors"
        >
          <div>
            <p className="text-sm font-semibold text-ink">
              Coordonnées complémentaires (facultatif)
            </p>
            <p className="text-xs text-slate">
              Organisation, téléphone ou e-mail si vous souhaitez être recontacté
            </p>
          </div>
          {showOptional ? (
            <ChevronUp className="w-4 h-4 text-slate shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate shrink-0" />
          )}
        </button>

        {showOptional && (
          <div className="px-4 pb-4 pt-2 border-t border-border space-y-4">
            <div>
              <Label htmlFor="ind-org">Organisation / Entreprise</Label>
              <Input
                id="ind-org"
                type="text"
                placeholder="Ex. : Hôtel Les Lémuriens"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="ind-phone">Téléphone</Label>
              <Input
                id="ind-phone"
                type="tel"
                autoComplete="tel"
                placeholder="Ex. : 034 00 000 00"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div>
              <Label htmlFor="ind-email">E-mail</Label>
              <Input
                id="ind-email"
                type="email"
                autoComplete="email"
                placeholder="Ex. : contact@exemple.mg"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) => setMarketingConsent(e.target.checked)}
                className="mt-1 w-4 h-4 accent-forest rounded border-border"
              />
              <span className="text-xs text-slate leading-relaxed">
                J&apos;accepte de recevoir occasionnellement des informations
                touristiques de l&apos;Office du Tourisme de Sainte-Marie
                (facultatif).
              </span>
            </label>
          </div>
        )}
      </Panel>

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-[10px] border border-danger/40 bg-[#FCEEEE] text-danger text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        disabled={submitting}
        className="w-full"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Enregistrement en cours...</span>
          </>
        ) : (
          <span>Confirmer mon inscription</span>
        )}
      </Button>
    </form>
  );
}
