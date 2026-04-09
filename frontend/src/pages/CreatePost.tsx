import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowLeft } from "lucide-react";
import { createPost } from "@/lib/api";

const categories = [
  { id: "1", name: "Instructions and Schedule" },
  { id: "2", name: "Changelog" },
  { id: "3", name: "Bug Reports" },
  { id: "4", name: "Localization Bugs" },
  { id: "5", name: "Community Clips" },
  { id: "6", name: "Community Hero Ideas" },
  { id: "7", name: "Community Item Ideas" },
];

const CreatePost = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("");
  const [priorityLevel, setPriorityLevel] = useState<number>(1);
  const [hoursInvested, setHoursInvested] = useState<number>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-select category from ?category=id query param
  useEffect(() => {
    const catParam = searchParams.get("category");
    if (catParam) {
      setCategory(catParam);
    }
  }, [searchParams]);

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
    if (!category) {
      setError("Please select a category.");
      return;
    }

    setIsSubmitting(true);
    try {
      await createPost(Number(category), title.trim(), content.trim(), Number(priorityLevel), Number(hoursInvested || 0));
      // Navigate back to the category page on success
      navigate(`/category/${category}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create post.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const backHref = category ? `/category/${category}` : "/";

  return (
    <div className="min-h-screen bg-background">
      {/* Header bar */}
      <div className="bg-card border-b border-border">
        <div className="container mx-auto px-4 py-4">
          <Link
            to={backHref}
            className="inline-flex items-center gap-2 text-primary hover:text-primary/80 mb-4 text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            {category ? "Back to Category" : "Back to Forum"}
          </Link>
          <h1 className="text-2xl font-bold text-foreground">
            Create New Post
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Share your thoughts with the community
          </p>
        </div>
      </div>

      {/* Form */}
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
                {/* Error */}
                {error && (
                  <div className="p-4 bg-destructive/10 border border-destructive/40 rounded-md">
                    <p className="text-sm text-destructive">{error}</p>
                  </div>
                )}

                {/* Category */}
                <div className="space-y-2">
                  <label
                    htmlFor="category"
                    className="block text-sm font-medium text-foreground"
                  >
                    Category <span className="text-destructive">*</span>
                  </label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger id="category">
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Title */}
                <div className="space-y-2">
                  <label
                    htmlFor="title"
                    className="block text-sm font-medium text-foreground"
                  >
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

                <div className="grid grid-cols-2 gap-4">
                  {/* Priority */}
                  <div className="space-y-2">
                    <label
                      htmlFor="priority"
                      className="block text-sm font-medium text-foreground"
                    >
                      Priority Level (1-5)
                    </label>
                    <Select value={String(priorityLevel)} onValueChange={(val) => setPriorityLevel(Number(val))}>
                      <SelectTrigger id="priority">
                        <SelectValue placeholder="Priority" />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3, 4, 5].map((level) => (
                          <SelectItem key={level} value={String(level)}>
                            {level} - {level === 1 ? 'Low' : level === 5 ? 'Critical' : 'Medium'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Hours */}
                  <div className="space-y-2">
                    <label
                      htmlFor="hours"
                      className="block text-sm font-medium text-foreground"
                    >
                      Hours Invested / Played
                    </label>
                    <Input
                      id="hours"
                      type="number"
                      min="0"
                      placeholder="e.g. 10"
                      value={hoursInvested}
                      onChange={(e) => setHoursInvested(e.target.value as any)}
                      disabled={isSubmitting}
                    />
                  </div>
                </div>

                {/* Content */}
                <div className="space-y-2">
                  <label
                    htmlFor="content"
                    className="block text-sm font-medium text-foreground"
                  >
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

                {/* Actions */}
                <div className="flex gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate(backHref)}
                    disabled={isSubmitting}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={
                      isSubmitting ||
                      !title.trim() ||
                      !content.trim() ||
                      !category
                    }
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
