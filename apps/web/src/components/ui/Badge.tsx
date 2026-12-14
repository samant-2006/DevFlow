import React from 'react';

export function Badge({
  children,
  className = 'bg-surface-muted text-foreground-muted border-border',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium leading-tight ${className}`}
    >
      {children}
    </span>
  );
}
