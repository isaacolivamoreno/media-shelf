export type CoverDraft = {
  file: File | null;
  ref: string;
  preview: string;
  clear: boolean;
};

export function emptyCover(): CoverDraft {
  return { file: null, ref: "", preview: "", clear: false };
}

export function coverFromUrl(url: string | null | undefined): CoverDraft {
  return { file: null, ref: "", preview: url || "", clear: false };
}

export function isImageFile(file: File | null | undefined): file is File {
  if (!file) return false;
  if (file.type.startsWith("image/")) return true;
  return /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp|tif|tiff)$/i.test(file.name);
}
