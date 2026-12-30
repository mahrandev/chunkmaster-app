"use client";

import dynamic from "next/dynamic";
import { useAuthModal } from "@/components/shared/auth-modal-context";

const AuthModal = dynamic(
  () => import("@/components/shared/auth-modal").then((mod) => mod.AuthModal),
  { ssr: false }
);

export function LazyAuthModal() {
  const { isOpen } = useAuthModal();

  if (!isOpen) {
    return null;
  }

  return <AuthModal />;
}
