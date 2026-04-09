import React, { useEffect, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { fetchPosts, adminDeletePost, type PostRow } from "@/lib/api";

const AdminPosts = () => {
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadPosts();
  }, []);

  const loadPosts = () => {
    fetchPosts()
      .then(setPosts)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load posts."))
      .finally(() => setLoading(false));
  };

  const handleDeletePost = async (post: PostRow) => {
    if (!window.confirm(`Delete post "${post.title}"?`)) return;
    try {
      await adminDeletePost(post.id);
      setPosts(posts.filter((p) => p.id !== post.id));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to delete post.");
    }
  };

  return (
    <>
      <h1 className="text-2xl font-bold mb-1">Posts</h1>
      <p className="text-muted-foreground mb-6">Manage user posts.</p>

      <div className="rounded-lg border bg-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground">Loading posts...</div>
        ) : error ? (
          <div className="p-8 text-center text-destructive">{error}</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Author</TableHead>
                <TableHead>Created At</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {posts.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-muted-foreground">{p.id}</TableCell>
                  <TableCell>{p.title}</TableCell>
                  <TableCell>{p.first_name} {p.last_name}</TableCell>
                  <TableCell className="text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="destructive" size="sm" onClick={() => handleDeletePost(p)}>
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </>
  );
};

export default AdminPosts;
