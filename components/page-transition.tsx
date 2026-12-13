"use client";

import { ViewTransition } from "react";

/**
 * Page changes swap instantly. Content does not slide in from the side:
 * motion on this site belongs to the inputs, not to navigation.
 */
export const PageTransition = ({ children }: { children: React.ReactNode }) => (
  <ViewTransition default="none">{children}</ViewTransition>
);
