export { labelize, blogQuery } from "@/lib/blog/format";
import { estimateReadTime } from "@/lib/blog/content";
export const estimateMinutes = (words: number) => estimateReadTime(words);
