import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { ChevronRight, Eye, Pin, Lock, Clock, Calendar, Edit, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ForumHeader from "@/components/ForumHeader";
import ForumFooter from "@/components/ForumFooter";
import { 
  fetchPost, 
  fetchComments, 
  submitComment, 
  updatePost, 
  deletePost, 
  togglePinPost,
  getStoredUser,
  type SinglePost,
  type CommentRow,
  type StoredUser
} from "@/lib/api";

const API_ORIGIN = (
  (import.meta as any).env?.VITE_API_URL || "http://localhost:3000/api"
).replace(/\/api\/?$/, "");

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
    if (diffMins < 60)
      return `${diffMins} minute${diffMins !== 1 ? "s" : ""} ago`;
    if (diffHours < 24)
      return `${diffHours} hour${diffHours !== 1 ? "s" : ""} ago`;
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    return d.toLocaleDateString();
  } catch {
    return raw;
  }
};

const PostPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [post, setPost] = useState<SinglePost | null>(null);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [user, setUser] = useState<StoredUser | null>(null);

  // Edit states
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editPriority, setEditPriority] = useState<number>(1);
  const [editHours, setEditHours] = useState<number>(0);

  // Comment state
  const [commentText, setCommentText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Handle initialization
  useEffect(() => {
    setUser(getStoredUser());
  }, []);

  const loadData = () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    Promise.all([
      fetchPost(Number(id)),
      fetchComments(Number(id))
    ])
      .then(([postData, commentsData]) => {
        setPost(postData);
        setComments(commentsData);
        setEditTitle(postData.title);
        setEditContent(postData.content);
        setEditPriority(postData.priority_level);
        setEditHours(postData.hours_invested);
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load post."),
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Handlers
  const handleSaveEdit = async () => {
    try {
      await updatePost(Number(id), editTitle, editContent, editPriority, editHours);
      setPost((prev) => prev ? { ...prev, title: editTitle, content: editContent, priority_level: editPriority, hours_invested: editHours } : null);
      setIsEditing(false);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to update post");
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this post?")) return;
    try {
      await deletePost(Number(id));
      navigate(`/category/${post?.category_id}`);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to delete post");
    }
  };

  const handleTogglePin = async () => {
    if (!post) return;
    try {
      await togglePinPost(Number(id), !post.is_pinned);
      setPost({ ...post, is_pinned: !post.is_pinned });
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to toggle pin");
    }
  };

  const handlePostComment = async () => {
    if (!commentText.trim()) return;
    setIsSubmitting(true);
    try {
      await submitComment(Number(id), commentText);
      setCommentText("");
      // Refresh comments
      const updatedComments = await fetchComments(Number(id));
      setComments(updatedComments);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to post comment");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isAuthor = user && post && (user.id === post.author_id || user.role === "admin");

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <ForumHeader />

      <div className="container mx-auto px-4 py-4 flex-1 max-w-5xl">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
          <Link to="/" className="hover:text-primary transition-colors">
            Forum
          </Link>
          <ChevronRight className="w-3 h-3" />
          {post ? (
            <>
              <Link
                to={`/category/${post.category_id}`}
                className="hover:text-primary transition-colors"
              >
                {post.category_name}
              </Link>
              <ChevronRight className="w-3 h-3" />
              <span className="text-foreground font-medium line-clamp-1">
                {post.title}
              </span>
            </>
          ) : (
            <span className="text-foreground font-medium">
              {loading ? "Loading…" : "Post"}
            </span>
          )}
        </nav>

        {/* Content */}
        {loading ? (
          <div className="bg-card rounded border border-border p-12 text-center text-muted-foreground">
            Loading post…
          </div>
        ) : error ? (
          <div className="bg-card rounded border border-border p-12 text-center">
            <p className="text-destructive">{error}</p>
            <button
              onClick={() => navigate("/")}
              className="mt-4 text-sm text-primary hover:underline"
            >
              Back to Forum
            </button>
          </div>
        ) : post ? (
          <div className="space-y-4">
            
            {/* Post Block */}
            <div className="bg-card rounded border border-border overflow-hidden">
              <div className="px-6 py-4 border-b border-border flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    {post.is_pinned && (
                      <Badge variant="secondary" className="gap-1 text-xs">
                        <Pin className="w-3 h-3" /> Pinned
                      </Badge>
                    )}
                    {post.is_locked && (
                      <Badge variant="outline" className="gap-1 text-xs">
                        <Lock className="w-3 h-3" /> Locked
                      </Badge>
                    )}
                    <Badge variant={post.priority_level >= 4 ? "destructive" : "default"} className="gap-1 text-xs">
                      Priority {post.priority_level}
                    </Badge>
                    <Badge variant="secondary" className="gap-1 text-xs">
                      {post.hours_invested} Hours
                    </Badge>
                  </div>

                  {isEditing ? (
                    <div className="mb-4">
                      <input
                        type="text"
                        className="w-full bg-background border border-border rounded px-3 py-2 text-foreground font-bold mb-2 focus:outline-none focus:border-primary"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                      />
                      <div className="flex gap-4">
                        <label className="text-sm">Priority: 
                          <select className="ml-2 bg-background border border-border rounded p-1 text-foreground" value={editPriority} onChange={e => setEditPriority(Number(e.target.value))}>
                            {[1, 2, 3, 4, 5].map(v => <option key={v} value={v}>{v}</option>)}
                          </select>
                        </label>
                        <label className="text-sm">Hours: 
                          <input type="number" className="ml-2 bg-background border border-border rounded p-1 w-20 text-foreground" min="0" value={editHours} onChange={e => setEditHours(Number(e.target.value))} />
                        </label>
                      </div>
                    </div>
                  ) : (
                    <h1 className="text-xl font-bold text-foreground break-words">
                      {post.title}
                    </h1>
                  )}

                  <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatRelative(post.created_at)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {post.views.toLocaleString()} views
                    </span>
                  </div>
                </div>

                {isAuthor && !isEditing && (
                  <div className="flex items-center gap-2 ml-4">
                    {user?.role === "admin" && (
                      <Button variant="outline" size="sm" onClick={handleTogglePin}>
                        <Pin className="w-4 h-4 mr-1"/> {post.is_pinned ? "Unpin" : "Pin"}
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
                      <Edit className="w-4 h-4 mr-1"/> Edit
                    </Button>
                    <Button variant="destructive" size="sm" onClick={handleDelete}>
                      <Trash2 className="w-4 h-4 mr-1"/> Delete
                    </Button>
                  </div>
                )}
              </div>

              {/* Post Body Section */}
              <div className="flex flex-col sm:flex-row">
                <div className="sm:w-48 flex-shrink-0 px-6 py-4 sm:border-r border-b sm:border-b-0 border-border bg-muted/10">
                  <div className="flex sm:flex-col items-center sm:items-center gap-3 text-center">
                    <Avatar className="h-16 w-16">
                      <AvatarImage
                        src={post.author_photo ? `${API_ORIGIN}${post.author_photo}` : undefined}
                      />
                      <AvatarFallback className="text-lg bg-primary/20 text-primary">
                        {post.author_first_name?.[0]}
                        {post.author_last_name?.[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-semibold text-sm text-primary">
                        {post.author_first_name} {post.author_last_name}
                      </p>
                      <p className="text-xs text-muted-foreground">Original Poster</p>
                    </div>
                  </div>
                </div>

                <div className="flex-1 px-6 py-4 min-w-0">
                  {isEditing ? (
                    <div className="space-y-4">
                      <textarea
                        className="w-full bg-background border border-border rounded p-3 text-foreground focus:outline-none focus:border-primary min-h-[200px]"
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <Button onClick={handleSaveEdit}>Save Changes</Button>
                        <Button variant="outline" onClick={() => {
                          setIsEditing(false);
                          setEditTitle(post.title);
                          setEditContent(post.content);
                          setEditPriority(post.priority_level);
                          setEditHours(post.hours_invested);
                        }}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="prose prose-sm prose-invert max-w-none text-foreground whitespace-pre-wrap break-words">
                      {post.content}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Comments List */}
            <div className="space-y-4 mt-8">
              {comments.map((comment, index) => (
                <div key={comment.id} className="bg-card rounded border border-border overflow-hidden">
                  <div className="flex flex-col sm:flex-row">
                    {/* Comment Author */}
                    <div className="sm:w-48 flex-shrink-0 px-6 py-4 sm:border-r border-b sm:border-b-0 border-border bg-muted/5">
                      <div className="flex sm:flex-col items-center sm:items-center gap-3 text-center">
                        <Avatar className="h-12 w-12">
                          <AvatarImage
                            src={comment.author_photo ? `${API_ORIGIN}${comment.author_photo}` : undefined}
                          />
                          <AvatarFallback className="text-sm bg-primary/20 text-primary">
                            {comment.author_first_name?.[0]}
                            {comment.author_last_name?.[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-semibold text-sm text-primary">
                            {comment.author_first_name} {comment.author_last_name}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Comment Content */}
                    <div className="flex-1 px-6 py-4 min-w-0 flex flex-col justify-between">
                      <div className="prose prose-sm prose-invert max-w-none text-foreground whitespace-pre-wrap break-words">
                        {comment.content}
                      </div>
                      <div className="flex items-center gap-4 mt-4 text-xs text-muted-foreground border-t border-border pt-2">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatRelative(comment.created_at)}
                        </span>
                        <span>#{index + 1}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Leave a Comment */}
            <div className="mt-8 pt-4 border-t border-border">
              {!post.is_locked ? (
                user ? (
                  <div className="bg-card rounded border border-border p-4">
                    <h3 className="text-sm font-semibold mb-3">Leave a Reply</h3>
                    <textarea
                      placeholder="Write your comment here..."
                      className="w-full bg-background border border-border rounded p-3 text-foreground text-sm focus:outline-none focus:border-primary min-h-[120px] mb-3"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                    />
                    <div className="flex justify-end">
                      <Button onClick={handlePostComment} disabled={!commentText.trim() || isSubmitting}>
                        {isSubmitting ? "Posting..." : "Post Reply"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-muted/20 border border-border rounded p-4 text-center">
                    <p className="text-sm text-muted-foreground mb-2">You must be logged in to reply to this thread.</p>
                    <div className="flex justify-center gap-2">
                      <Button variant="default" size="sm" asChild><Link to="/login">Log in</Link></Button>
                      <Button variant="outline" size="sm" asChild><Link to="/register">Register</Link></Button>
                    </div>
                  </div>
                )
              ) : (
                <div className="bg-muted/20 border border-border rounded p-4 text-center text-muted-foreground text-sm flex items-center justify-center gap-2">
                  <Lock className="w-4 h-4"/> This thread is locked.
                </div>
              )}
            </div>

          </div>
        ) : null}
      </div>

      <ForumFooter />
    </div>
  );
};

export default PostPage;

