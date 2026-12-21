import type { Metadata } from "next";

import { getT } from "@/i18n/server";

import { SignupForm } from "./signup-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Criar conta") };
}

export default function CadastroPage() {
  return <SignupForm />;
}
