export const CHUNK_SIZE = 8 * 1024 * 1024;
export const MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024;
export const MAX_FILES = 100;
const extensions = {jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",gif:"image/gif",webp:"image/webp",heic:"image/heic",heif:"image/heif",avif:"image/avif",mov:"video/quicktime",mp4:"video/mp4",m4v:"video/x-m4v",webm:"video/webm","3gp":"video/3gpp"};
export function mediaType(name, type) {
  const extension = name.toLowerCase().split(".").pop();
  if (!extensions[extension]) return null;
  return extensions[extension];
}
export function safeName(name) {
  return String(name).replace(/[\\/\u0000-\u001f\u007f]/g, "_").slice(-180) || "wedding-moment";
}
export function validateFile(file) {
  if (!file || typeof file.name !== "string" || !Number.isSafeInteger(file.size) || file.size <= 0) return "Choose a photo or video that is not empty.";
  if (file.size > MAX_FILE_SIZE) return "Please choose files smaller than 2 GB each.";
  if (!mediaType(file.name, file.type)) return "Choose a photo or video (including HEIC, JPG, PNG, MOV or MP4).";
  return null;
}
export function uploadedOffset(range) {
  const match = /^bytes=0-(\d+)$/.exec(range || "");
  return match ? Number(match[1]) + 1 : 0;
}
