import { blogContentBatchA } from "./blog-content-batch-a";
import { blogContentBatchB } from "./blog-content-batch-b";
import { blogContentBatchC } from "./blog-content-batch-c";
import { blogContentNew } from "./blog-content-new";

export const blogPostContent: Record<string, string> = {
  ...blogContentNew,
  ...blogContentBatchA,
  ...blogContentBatchB,
  ...blogContentBatchC,
};
