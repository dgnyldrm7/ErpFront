import type { Metadata } from "next";
import { SystemStatusView } from "@/components/shared/SystemStatusView";

export const metadata: Metadata = {
  title: "404 — Sayfa Bulunamadı | MsbAlfa Plastik ERP",
  description: "Aradığınız sayfa bulunamadı.",
};

export default function RootNotFound() {
  return <SystemStatusView variant="not-found" />;
}

