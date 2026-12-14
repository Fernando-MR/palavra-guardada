import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { Spinner } from "./ui";
import { AppLayout } from "./Layout";

/** Exige sessão. Sem termos aceitos, leva a /boas-vindas. */
export function RequireAuth() {
  const { session, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner />;
  if (!session) return <Navigate to="/entrar" replace />;
  if (!profile || profile.id !== session.user.id) {
    return (
      <AppLayout>
        <Spinner />
      </AppLayout>
    );
  }
  const onWelcome = location.pathname === "/boas-vindas";
  if (!profile.terms_accepted_at && !onWelcome) return <Navigate to="/boas-vindas" replace />;
  if (profile.terms_accepted_at && onWelcome) return <Navigate to="/painel" replace />;
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}
