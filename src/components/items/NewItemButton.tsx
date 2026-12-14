import { Suspense, type ComponentProps } from "react";
import { connection } from "next/server";
import { auth } from "@/auth";
import NewItemDialog from "@/components/items/NewItemDialog";
import { canUploadFiles } from "@/lib/billing/limits";
import { UPLOAD_ITEM_TYPES } from "@/lib/uploads";

type NewItemButtonProps = Omit<ComponentProps<typeof NewItemDialog>, "lockedTypes" | "disabled">;

// Works out on the server whether files and images are locked for this user, so the client never
// decides Pro status. createItem and POST /api/upload check again; the lock is only a hint.
async function NewItemDialogWithAccess(props: NewItemButtonProps) {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  const uploadsAllowed = userId ? await canUploadFilesOrAllow(userId) : true;
  return <NewItemDialog {...props} lockedTypes={uploadsAllowed ? undefined : UPLOAD_ITEM_TYPES} />;
}

// A failed check shouldn't break the top bar or the page header, so show the types unlocked;
// createItem and POST /api/upload still enforce the limits
async function canUploadFilesOrAllow(userId: string): Promise<boolean> {
  try {
    return (await canUploadFiles(userId)).allowed;
  } catch (error) {
    console.error("Failed to check upload access:", error);
    return true;
  }
}

export default function NewItemButton(props: NewItemButtonProps) {
  return (
    <Suspense fallback={<NewItemDialog {...props} disabled />}>
      <NewItemDialogWithAccess {...props} />
    </Suspense>
  );
}
