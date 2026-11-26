import { GroupWizard } from "@/components/visitor/GroupWizard";
import { VisitorShell } from "@/components/visitor/VisitorShell";

export default function GroupRegisterPage() {
  return (
    <VisitorShell backHref="/" backLabel="Changer de mode">
      <GroupWizard />
    </VisitorShell>
  );
}
