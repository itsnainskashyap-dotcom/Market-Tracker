import { ReactNode } from "react";
import { useLocation, Redirect } from "wouter";
import { useGetCurrentUser } from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";

export function ProtectedRoute({ children, adminOnly = false }: { children: ReactNode, adminOnly?: boolean }) {
  const { data, isLoading } = useGetCurrentUser();
  const [, setLocation] = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!data?.authenticated || !data.user) {
    return <Redirect to="/login" />;
  }

  if (adminOnly && !data.user.isAdmin) {
    return <Redirect to="/dashboard" />;
  }

  return <>{children}</>;
}
