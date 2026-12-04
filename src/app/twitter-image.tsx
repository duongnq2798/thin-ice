/** X / Twitter gets the same card as Open Graph (src/app/opengraph-image.tsx). */
import Image, { alt as ogAlt, contentType as ogContentType, size as ogSize } from "./opengraph-image";

export const alt = ogAlt;
export const size = ogSize;
export const contentType = ogContentType;

export default Image;
