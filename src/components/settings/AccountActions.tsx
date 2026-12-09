import ProfileSection from "@/components/profile/ProfileSection";
import ChangePasswordDialog from "@/components/settings/ChangePasswordDialog";
import DeleteAccountDialog from "@/components/settings/DeleteAccountDialog";

interface AccountActionsProps {
  hasPassword: boolean;
}

export default function AccountActions({ hasPassword }: AccountActionsProps) {
  return (
    <ProfileSection title="Account" description="Manage your password and account">
      <div className="space-y-6">
        {hasPassword && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium">Password</p>
              <p className="text-sm text-muted-foreground">Change the password you sign in with.</p>
            </div>
            <ChangePasswordDialog />
          </div>
        )}
        <div className="flex flex-col gap-3 rounded-lg border border-destructive/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-destructive">Delete account</p>
            <p className="text-sm text-muted-foreground">
              Permanently remove your account and all of its data.
            </p>
          </div>
          <DeleteAccountDialog />
        </div>
      </div>
    </ProfileSection>
  );
}
