import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchPosts, PostRow } from "@/lib/api";
import ForumHeader from "@/components/ForumHeader";
import ForumFooter from "@/components/ForumFooter";
import { Button } from "@/components/ui/button";

export default function PostsList() {
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPosts()
      .then((data) => setPosts(data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex flex-col min-h-screen">
      <ForumHeader />
      <main className="flex-1 container mx-auto px-4 py-8 max-w-4xl">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold">Community Posts</h1>
          <Button asChild>
            <Link to="/posts/new">Create Post</Link>
          </Button>
        </div>
        {loading ? (
          <p>Loading posts...</p>
        ) : (
          <div className="space-y-4">
            {posts.length === 0 ? (
              <p>No posts yet. Be the first to create one!</p>
            ) : (
              posts.map((post) => (
                <div key={post.id} className="p-4 bg-card border rounded-lg shadow-sm hover:shadow transition-shadow">
                  <Link to={`/posts/${post.id}`}>
                    <h2 className="text-xl font-bold text-primary mb-2 hover:underline hover:text-primary/80 transition-colors">{post.title}</h2>
                  </Link>
                  <p className="text-sm text-foreground/80 mb-4 line-clamp-2">{post.content}</p>
                  <div className="flex gap-4 text-xs text-muted-foreground font-medium">
                    <span>By {post.first_name} {post.last_name}</span>
                    <span>{new Date(post.created_at).toLocaleDateString()}</span>
                    <span className="flex items-center gap-1">👁 {post.view_count} views</span>
                    <span className="flex items-center gap-1">❤ {post.like_count} likes</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>
      <ForumFooter />
    </div>
  );
}
