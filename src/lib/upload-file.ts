// Browser-side upload: asks POST /api/upload for a presigned URL, then PUTs the file straight to R2

import { resolveUploadContentType, type UploadItemType } from "@/lib/uploads";
import type { UploadUrlResponse } from "@/types/items";

const UPLOAD_FAILED = "The upload failed. Please try again.";

export class UploadError extends Error {
  // True when the server refused because uploads need Pro (403)
  constructor(
    message: string,
    readonly upgradeRequired = false,
  ) {
    super(message);
  }
}

async function requestUploadUrl(type: UploadItemType, file: File) {
  const contentType = resolveUploadContentType(type, file.name, file.type) ?? file.type;
  const response = await fetch("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, fileName: file.name, contentType, size: file.size }),
  });
  const result = (await response.json().catch(() => null)) as UploadUrlResponse | null;
  if (!result?.success || !result.data) {
    throw new UploadError(result?.error ?? UPLOAD_FAILED, response.status === 403);
  }
  return result.data;
}

// fetch can't report upload progress, so this uses XMLHttpRequest
function putFile(
  url: string,
  file: File,
  contentType: string,
  onProgress: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    // Must match the Content-Type the URL was signed with
    request.setRequestHeader("Content-Type", contentType);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new UploadError(UPLOAD_FAILED));
    };
    request.onerror = () => reject(new UploadError(UPLOAD_FAILED));
    request.send(file);
  });
}

// Returns the R2 key to send with createItem
export async function uploadFile(
  type: UploadItemType,
  file: File,
  onProgress: (percent: number) => void,
): Promise<string> {
  const { uploadUrl, key, contentType } = await requestUploadUrl(type, file);
  onProgress(0);
  await putFile(uploadUrl, file, contentType, onProgress);
  return key;
}
