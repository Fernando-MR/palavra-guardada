import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Outlet, RouterProvider } from "react-router-dom";
import "./styles.css";
import { AuthProvider } from "@/lib/auth";
import { RequireAuth } from "@/components/RequireAuth";
import Home from "@/pages/Home";
import Entrar from "@/pages/Entrar";
import Confirmar from "@/pages/Confirmar";
import BoasVindas from "@/pages/BoasVindas";
import Painel from "@/pages/Painel";
import GuardiaoPage from "@/pages/Guardiao";
import Configuracoes from "@/pages/Configuracoes";
import { ComingSoon, NotFound } from "@/pages/Legal";
import Acao from "@/pages/Acao";
import Entrega from "@/pages/Entrega";

// O editor é pesado; só carrega quando alguém abre uma mensagem.
const loadEditor = async () => ({ Component: (await import("@/pages/MensagemEditor")).default });

const router = createBrowserRouter([
  {
    element: (
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    ),
    children: [
      { path: "/", element: <Home /> },
      { path: "/entrar", element: <Entrar /> },
      { path: "/confirmar", element: <Confirmar /> },
      { path: "/acao", element: <Acao /> },
      { path: "/entrega", element: <Entrega /> },
      { path: "/termos", element: <ComingSoon title="Termos de Uso" /> },
      { path: "/privacidade", element: <ComingSoon title="Política de Privacidade" /> },
      {
        element: <RequireAuth />,
        children: [
          { path: "/boas-vindas", element: <BoasVindas /> },
          { path: "/painel", element: <Painel /> },
          { path: "/guardiao", element: <GuardiaoPage /> },
          { path: "/mensagem/nova", lazy: loadEditor },
          { path: "/mensagem/:id", lazy: loadEditor },
          { path: "/configuracoes", element: <Configuracoes /> },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
], { basename: import.meta.env.BASE_URL.replace(/\/$/, "") || "/" });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
