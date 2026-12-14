"use client";

import { createContext } from "react";

export type AppealStatus = "checking" | "active" | "restricted";
export const AppealStatusContext = createContext<((status: AppealStatus) => void) | null>(null);
