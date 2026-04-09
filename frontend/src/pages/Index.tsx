import { useEffect, useState } from "react";
import ForumHeader from "@/components/ForumHeader";
import ForumCategory from "@/components/ForumCategory";
import ForumSidebar from "@/components/ForumSidebar";
import ForumFooter from "@/components/ForumFooter";
import { fetchCategoryStats, type CategoryStat } from "@/lib/api";

const formatRelative = (raw: string) => {
  try {
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return raw;
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    return d.toLocaleDateString();
  } catch {
    return raw;
  }
};

const Index = () => {
  const [categories, setCategories] = useState<CategoryStat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCategoryStats()
      .then(setCategories)
      .catch(() => setCategories([]))
      .finally(() => setLoading(false));
  }, []);

  // Convert API data into the shape ForumCategory expects
  const generalItems = categories.map((cat) => ({
    id: String(cat.id),
    name: cat.name,
    description: cat.description ?? undefined,
    threads: cat.thread_count,
    messages: cat.thread_count, // We only have thread count; using same value
    lastPost: cat.latest_post
      ? {
          title: cat.latest_post.title,
          author: `${cat.latest_post.author_first_name} ${cat.latest_post.author_last_name}`,
          avatar: cat.latest_post.author_photo ?? "",
          time: formatRelative(cat.latest_post.created_at),
          postId: cat.latest_post.id,
        }
      : undefined,
  }));

  return (
    <div className="min-h-screen bg-background">
      <ForumHeader />

      {/* Page Title */}
      <div className="container mx-auto px-4 py-4">
        <h1 className="text-xl font-semibold text-foreground">Forum</h1>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Forum Categories */}
          <div className="flex-1 min-w-0">
            {loading ? (
              <div className="bg-card rounded border border-border p-12 text-center text-muted-foreground">
                Loading categories…
              </div>
            ) : generalItems.length === 0 ? (
              <div className="bg-card rounded border border-border p-12 text-center text-muted-foreground">
                No categories found.
              </div>
            ) : (
              <ForumCategory title="General" items={generalItems} />
            )}
          </div>

          {/* Sidebar */}
          <div className="w-full lg:w-80 flex-shrink-0">
            <ForumSidebar />
          </div>
        </div>
      </div>

      <ForumFooter />
    </div>
  );
};

export default Index;

