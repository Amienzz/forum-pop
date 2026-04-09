import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { fetchPost, likePost, deletePost, PostRow, getStoredUser } from "@/lib/api";
import ForumHeader from "@/components/ForumHeader";
import ForumFooter from "@/components/ForumFooter";
import { Button } from "@/components/ui/button";

export default function ViewPost() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState<PostRow | null>(null);
  const [loading, setLoading] = useState(true);
  
  const user = getStoredUser();

  const loadPost = () => {
    fetchPost(Number(id))
      .then((data) => setPost(data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPost();
  }, [id]);

  const handleLike = async () => {
    try {
      await likePost(Number(id));
      loadPost(); // refresh likes
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this post?")) return;
    try {
      await deletePost(Number(id));
      navigate("/posts");
    } catch (e) {
      console.error(e);
    }
  };

  if (loading) return <div>Loading...</div>;
  if (!post) return <div>Post not found</div>;

  const isOwner = user?.id === post.user_id;
  const isAdmin = user?.role === 'admin';

  return (
    <div className="flex flex-col min-h-screen">
      <ForumHeader />
      <main className="flex-1 container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-4">
          <Link to="/posts" className="text-primary hover:underline font-medium">&larr; Back to Posts</Link>
        </div>
        <div className="bg-card p-8 rounded-xl shadow-lg border">
          <h1 className="text-3xl font-bold mb-4">{post.title}</h1>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground mb-8 pb-4 border-b">
            <span>By <span className="font-semibold text-foreground/80">{post.first_name} {post.last_name}</span></span>
            <span>Created {new Date(post.created_at).toLocaleDateString()}</span>
            <span>👁 {post.view_count} views</span>
            <span>❤ {post.like_count} likes</span>
          </div>
          <div className="prose prose-neutral max-w-none mb-12 whitespace-pre-wrap text-[15px] leading-relaxed">
            {post.content}
          </div>
          <div className="flex flex-wrap items-center gap-4 bg-muted/30 p-4 rounded-lg">
            <Button onClick={handleLike} className="gap-2">
              ❤ Like ({post.like_count})
            </Button>
            
            {(isOwner || isAdmin) && (
              <div className="ml-auto flex gap-3">
                {isOwner && (
                  <Button variant="outline" asChild>
                    <Link to={`/posts/${post.id}/edit`}>Edit</Link>
                  </Button>
                )}
                <Button variant="destructive" onClick={handleDelete}>Delete</Button>
              </div>
            )}
          </div>
        </div>
      </main>
      <ForumFooter />
    </div>
  );
}
