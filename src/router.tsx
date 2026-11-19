import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // Desempenho: dados ficam "frescos" por 30s (sem nova busca ao trocar de tela ou voltar à aba
  // nesse intervalo) e falhas tentam de novo só 1 vez. Consultas com staleTime próprio continuam valendo.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1 },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Baixa o código da próxima tela quando o mouse passa sobre o link (navegação quase instantânea).
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });

  return router;
};
