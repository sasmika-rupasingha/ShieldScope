/** The only messages ShieldScope's parts send each other. Receivers check the sender and the shape. */
import type { ScanResult } from "./checks";

export type Message = { type: "scan"; tabId: number } | { type: "guard"; on: boolean };

export type Reply = { ok: true; result?: ScanResult } | { ok: false; error: string };

export function parseMessage(v: unknown): Message | null {
  if (typeof v !== "object" || v === null) return null;
  const m = v as Record<string, unknown>;
  if (m.type === "scan" && Number.isInteger(m.tabId) && (m.tabId as number) >= 0) return { type: "scan", tabId: m.tabId as number };
  if (m.type === "guard" && typeof m.on === "boolean") return { type: "guard", on: m.on };
  return null;
}

export const fromUs = (sender: chrome.runtime.MessageSender) => sender.id === chrome.runtime.id && !sender.tab; // extension pages only

export const send = (m: Message) => chrome.runtime.sendMessage(m) as Promise<Reply>;

export interface RecentScan {
  host: string;
  grade: ScanResult["grade"];
  score: number;
  at: string;
}

export const RECENT_KEY = "recent";
export const GUARD_KEY = "guard";
export const GUARD_WANTED_KEY = "guardWanted"; // the user asked for the guard; set before the permission prompt
export const TRUSTED_KEY = "trusted"; // hosts the user said are fine despite a look-alike warning
