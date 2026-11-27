import { RefreshCw, Smartphone, Wifi } from "lucide-react";
import Link from "next/link";
import { Panel } from "@/components/ui/primitives";
import { VisitorShell } from "@/components/visitor/VisitorShell";

export default function OfflineHelpPage() {
  return (
    <VisitorShell backHref="/" backLabel="Accueil">
      <Panel className="p-5 sm:p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-tint text-brand-ink border border-brand/25 flex items-center justify-center shrink-0">
            <Wifi className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-ink">
              Connexion au réseau local du stand
            </h1>
            <p className="text-sm text-slate mt-1">
              L&apos;application fonctionne sans Internet, directement sur le
              réseau Wi-Fi de l&apos;OTSM.
            </p>
          </div>
        </div>

        <ol className="space-y-3 text-sm text-ink list-decimal pl-5 leading-relaxed">
          <li>
            Ouvrez les paramètres Wi-Fi de votre téléphone et sélectionnez le
            réseau <strong>OTSM-FOIRE-2026</strong>.
          </li>
          <li>
            Lorsque votre téléphone affiche{" "}
            <strong>« Aucun accès Internet »</strong> ou{" "}
            <strong>« Réseau sans connexion »</strong>, choisissez{" "}
            <strong>Rester connecté</strong>.
          </li>
          <li>
            Si la page ne s&apos;ouvre pas, désactivez temporairement vos{" "}
            <strong>données mobiles (4G/3G)</strong> afin que le téléphone ne
            quitte pas le Wi-Fi du stand.
          </li>
          <li>
            Scannez ensuite le second QR Code (« Inscription ») ou demandez à un
            agent OTSM de vous enregistrer depuis sa tablette.
          </li>
        </ol>

        <div className="p-3.5 rounded-xl bg-ivory border border-border flex items-start gap-2.5 text-xs text-slate">
          <Smartphone className="w-4 h-4 text-brand shrink-0 mt-0.5" />
          <p>
            Compatible Android (Chrome, Firefox) et iPhone (Safari). Aucune
            application supplémentaire n&apos;est nécessaire.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 w-full min-h-12 px-5 rounded-xl bg-obsidian text-white font-semibold text-sm hover:bg-[#23252A] transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Réessayer l&apos;accès au formulaire</span>
        </Link>
      </Panel>
    </VisitorShell>
  );
}
