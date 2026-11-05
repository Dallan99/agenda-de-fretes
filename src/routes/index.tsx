import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  ssr: false,
  beforeLoad: () => {
    throw redirect({ to: "/busca" });
  },
  head: () => ({
    meta: [
      { title: "Agenda de Fretes – ConexVelo" },
      { name: "description", content: "Encontre transportadores por modal e estado e chame no WhatsApp." },
      { property: "og:title", content: "Agenda de Fretes – ConexVelo" },
      { property: "og:description", content: "Encontre transportadores por modal e estado e chame no WhatsApp." },
    ],
  }),
});
