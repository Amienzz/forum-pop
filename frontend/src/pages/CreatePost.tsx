import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft } from "lucide-react";
import { createPost } from "@/lib/api";

const CreatePost = () => {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Please enter a post title.");
      return;
    }
    if (!content.trim()) {
      setError("Please enter post content.");
      return;
    }

    setIsSubmitting(true);
    try {
      await createPost(title.trim(), content.trim());
      navigate("/posts");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create post.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-card border-b border-border">
        <div className="container mx-auto px-4 py-4">
          <Link
            to="/posts"
            className="inline-flex items-center gap-2 text-primary hover:text-primary/80 mb-4 text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Posts
          </Link>
          <h1 className="text-2xl font-bold text-foreground">
            Create New Post
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Share your thoughts with the community
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <Card>
            <CardHeader>
              <CardTitle>New Discussion</CardTitle>
              <CardDescription>
                Fill out the form below to create a new post in the forum.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                {error && (
                  <div className="p-4 bg-destructive/10 border border-destructive/40 rounded-md">
                    <p className="text-sm text-destructive">{error}</p>
                  </div>
                )}

                <div className="space-y-2">
                  <label htmlFor="title" className="block text-sm font-medium text-foreground">
                    Post Title <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="title"
                    placeholder="Enter a descriptive title for your post"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={255}
                    disabled={isSubmitting}
                  />
                  <p className="text-xs text-muted-foreground text-right">
                    {title.length} / 255
                  </p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="content" className="block text-sm font-medium text-foreground">
                    Post Content <span className="text-destructive">*</span>
                  </label>
                  <Textarea
                    id="content"
                    placeholder="Write your post content here…"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className="min-h-56 resize-y"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate("/posts")}
                    disabled={isSubmitting}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting || !title.trim() || !content.trim()}
                  >
                    {isSubmitting ? "Creating…" : "Create Post"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default CreatePost;
