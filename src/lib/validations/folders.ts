import { z } from "zod";
import { FOLDER_COLORS, FOLDER_NAME_MAX_LENGTH } from "@/lib/constants/folders";

// Used to create a folder and to rename or recolor one
export const folderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(FOLDER_NAME_MAX_LENGTH, `Name must be ${FOLDER_NAME_MAX_LENGTH} characters or less`),
  color: z.enum(FOLDER_COLORS, { error: "Choose a color" }),
});

export type FolderInput = z.input<typeof folderSchema>;
export type FolderData = z.output<typeof folderSchema>;
