import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const upper = (code || "").toUpperCase();
  return {
    title: `Convite ${upper} — Clube do Livro`,
    description: `Você recebeu um convite (código ${upper}) para acompanhar leituras em grupo, combinar prazos e girar a roleta do próximo livro.`,
    openGraph: {
      title: `Convite para o Clube do Livro (${upper})`,
      description:
        "Entre com sua conta Google para acompanhar a trilha de leitura do grupo e participar da próxima roleta.",
    },
  };
}

export default function InviteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
