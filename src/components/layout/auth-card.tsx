"use client";

import { motion } from "motion/react";

/** Animated wrapper for the auth forms: title, description, body, footer. */
export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="mb-8 space-y-2">
        <h1 className="text-2xl md:text-3xl">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
      {footer && <div className="mt-8 text-center text-sm text-muted-foreground">{footer}</div>}
    </motion.div>
  );
}
