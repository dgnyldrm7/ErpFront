"use client";

import { SystemStatusView } from "@/components/shared/SystemStatusView";

export interface AccessDeniedProps {
  title?: string;
  message?: string;
}

export function AccessDenied({ title, message }: AccessDeniedProps) {
  return (
    <SystemStatusView
      variant="forbidden"
      embedded
      title={title}
      description={message}
    />
  );
}
