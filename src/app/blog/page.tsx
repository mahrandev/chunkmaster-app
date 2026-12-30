import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, User } from "lucide-react";
import type { Metadata } from "next";
import { blogPosts } from "@/data/blog-posts";

export const metadata: Metadata = {
  title: "English Vocabulary, FSRS & Arabic Learning Guides — مدونة تعلم الإنجليزية",
  description:
    "Expert bilingual guides on Core Essential Vocabulary (3,600 Words), Legal & Business English, Call Center English, CEFR placement tests, Animation Shadowing, and FSRS spaced repetition.",
  alternates: {
    canonical: "/blog",
  },
};


export default async function BlogIndexPage() {
  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-12">
        {/* Header */}
        <div className="text-center space-y-4">
          <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none hover:bg-blue-500/10 py-1 px-3 text-xs font-bold uppercase tracking-wider">
            Learning Guides
          </Badge>
          <h1 className="text-4xl font-extrabold text-foreground tracking-tight sm:text-5xl">
            ChunkMaster Blog
          </h1>
          <p className="text-muted-foreground text-base max-w-xl mx-auto leading-relaxed">
            Read articles and scientific insights to supercharge your vocabulary acquisition and learning techniques.
          </p>
        </div>

        {/* Blog Post List */}
        <div className="space-y-6">
          {blogPosts.map((post) => (
            <Link key={post.slug} href={`/blog/${post.slug}`} className="block group">
              <Card
                dir={post.dir || "ltr"}
                lang={post.lang || "en"}
                className="border border-border/60 bg-card hover:bg-muted/30 hover:border-blue-500/30 transition-all cursor-pointer overflow-hidden"
              >
                <CardContent className="p-6 md:p-8 space-y-4">
                  <div className="flex justify-between items-center gap-2 flex-wrap">
                    <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none hover:bg-blue-500/10 text-[10px] font-semibold py-0.5 px-2">
                      {post.category}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">{post.readTime}</span>
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-xl md:text-2xl font-bold text-foreground tracking-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {post.title}
                    </h2>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      {post.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-muted-foreground pt-2 border-t border-border/60">
                    <span className="flex items-center gap-1">
                      <User className="size-3.5" /> {post.author}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3.5" /> {post.date}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {/* Navigation */}
        <div className="border-t border-border/60 pt-8 text-center">
          <Link href="/" className="text-blue-400 hover:text-blue-600 dark:text-blue-400 underline text-sm">
            Back to Home Page
          </Link>
        </div>
      </div>
    </div>
  );
}
