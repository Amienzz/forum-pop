import React, { useEffect, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  fetchAdminUsers,
  updateUserCanPost,
  deleteUser,
  type AdminUserRow,
} from "@/lib/api";

const API_ORIGIN = (
  import.meta.env.VITE_API_URL || "http://localhost:3000/api"
).replace(/\/api\/?$/, "");

const AdminUsers = () => {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [managingUser, setManagingUser] = useState<AdminUserRow | null>(null);
  const [canPostEnabled, setCanPostEnabled] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = () => {
    fetchAdminUsers()
      .then(setUsers)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Failed to load users."),
      )
      .finally(() => setLoading(false));
  };

  const formatDate = (raw: string) => {
    try {
      const d = new Date(raw);
      return Number.isNaN(d.getTime()) ? raw : d.toLocaleDateString();
    } catch {
      return raw;
    }
  };

  const openManageDialog = (user: AdminUserRow) => {
    setManagingUser(user);
    setCanPostEnabled(user.can_post);
    setActionError(null);
  };

  const closeManageDialog = () => {
    setManagingUser(null);
    setCanPostEnabled(false);
    setActionError(null);
  };

  const handleSavePostPermission = async () => {
    if (!managingUser) return;

    setIsSaving(true);
    setActionError(null);
    try {
      await updateUserCanPost(managingUser.id, canPostEnabled);
      setUsers(
        users.map((u) =>
          u.id === managingUser.id ? { ...u, can_post: canPostEnabled } : u,
        ),
      );
      closeManageDialog();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Failed to update permission",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!managingUser) return;

    if (
      !confirm(
        `Are you sure you want to delete ${managingUser.first_name} ${managingUser.last_name}? This action cannot be undone.`,
      )
    ) {
      return;
    }

    setIsSaving(true);
    setActionError(null);
    try {
      await deleteUser(managingUser.id);
      setUsers(users.filter((u) => u.id !== managingUser.id));
      closeManageDialog();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Failed to delete user");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <h1 className="text-2xl font-bold mb-1">Users</h1>
      <p className="text-muted-foreground mb-6">
        View and manage registered users. Admin only.
      </p>

      <div className="rounded-lg border bg-card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground">
            Loading users…
          </div>
        ) : error ? (
          <div className="p-8 text-center text-destructive">{error}</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">Actions</TableHead>
                <TableHead className="w-12">Avatar</TableHead>
                <TableHead>ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Can Post</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openManageDialog(u)}
                    >
                      Manage
                    </Button>
                  </TableCell>
                  <TableCell>
                    <Avatar className="h-8 w-8">
                      <AvatarImage
                        src={
                          u.profile_photo_path
                            ? `${API_ORIGIN}${u.profile_photo_path}`
                            : undefined
                        }
                        alt=""
                      />
                      <AvatarFallback className="text-xs">
                        {u.first_name?.[0]}
                        {u.last_name?.[0]}
                      </AvatarFallback>
                    </Avatar>
                  </TableCell>
                  <TableCell className="font-mono text-muted-foreground">
                    {u.id}
                  </TableCell>
                  <TableCell>
                    {u.first_name} {u.last_name}
                  </TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {u.phone_number ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={u.role === "admin" ? "default" : "secondary"}
                    >
                      {u.role as React.ReactNode}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={u.can_post ? "default" : "outline"}>
                      {u.can_post ? "Yes" : "No"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(u.created_at)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog
        open={!!managingUser}
        onOpenChange={(open) => !open && closeManageDialog()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage User</DialogTitle>
            <DialogDescription>
              {managingUser &&
                `${managingUser.first_name} ${managingUser.last_name} (${managingUser.email})`}
            </DialogDescription>
          </DialogHeader>

          {actionError && (
            <div className="p-3 bg-destructive/10 text-destructive rounded-md text-sm">
              {actionError}
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="can-post"
                checked={canPostEnabled}
                onCheckedChange={(checked) =>
                  setCanPostEnabled(checked as boolean)
                }
                disabled={isSaving}
              />
              <label
                htmlFor="can-post"
                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
              >
                Can Post?
              </label>
            </div>
          </div>

          <DialogFooter className="flex gap-2 pt-4">
            <Button
              variant="destructive"
              onClick={handleDeleteUser}
              disabled={isSaving}
            >
              Delete User
            </Button>
            <div className="flex-1" />
            <Button
              variant="outline"
              onClick={closeManageDialog}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button onClick={handleSavePostPermission} disabled={isSaving}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AdminUsers;
