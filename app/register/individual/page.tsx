import { IndividualForm } from "@/components/visitor/IndividualForm";
import { VisitorShell } from "@/components/visitor/VisitorShell";

export default function IndividualRegisterPage() {
  return (
    <VisitorShell backHref="/" backLabel="Changer de mode">
      <IndividualForm />
    </VisitorShell>
  );
}
