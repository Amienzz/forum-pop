import { useIdleTimeout } from "@/hooks/useIdleTimeout";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function SessionTimeoutWrapper({ children }: { children: React.ReactNode }) {
  const { showWarning, keepAlive, handleLogout } = useIdleTimeout();

  return (
    <>
      {children}
      <Dialog open={showWarning} onOpenChange={(val) => { if (!val) keepAlive(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Session Expiry Warning</DialogTitle>
            <DialogDescription>
              Your session will expire in 1 minute due to inactivity. Do you want to stay logged in?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={handleLogout}>Log Out</Button>
            <Button onClick={keepAlive}>Stay Logged In</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
