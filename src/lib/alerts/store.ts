import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/config/constants";
import type { AlertsConfig } from "./config";
import type { AlertKind, DueAlert } from "./digest";

/** Calls to the functions in supabase/migrations/*_email_alerts.sql. */

export interface ListedAlert {
  id: string;
  kind: AlertKind;
  target_id: string;
  target_name: string;
}

async function rpc<T>(config: AlertsConfig, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const db = createClient(SUPABASE_URL, config.supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    // Next.js must never serve someone's alerts from its data cache.
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return data as T;
}

export function requestAlert(
  config: AlertsConfig,
  alert: { email: string; kind: AlertKind; targetId: string; targetName: string }
) {
  return rpc<{ status: "send" | "active" | "limited" | "busy"; subscription_id?: string }>(config, "alert_request", {
    p_email: alert.email,
    p_kind: alert.kind,
    p_target_id: alert.targetId,
    p_target_name: alert.targetName,
  });
}

export const undoRequest = (config: AlertsConfig, subscriptionId: string) =>
  rpc<null>(config, "alert_request_undo", { p_subscription_id: subscriptionId });

export const confirmAlert = (config: AlertsConfig, subscriptionId: string) =>
  rpc<string | null>(config, "alert_confirm", { p_subscription_id: subscriptionId });

export const listAlerts = (config: AlertsConfig, subscriberId: string) =>
  rpc<ListedAlert[]>(config, "alert_list", { p_subscriber_id: subscriberId });

/** Without a subscription id, removes every alert and the address itself. */
export const removeAlerts = (config: AlertsConfig, subscriberId: string, subscriptionId: string | null) =>
  rpc<null>(config, "alert_remove", { p_subscriber_id: subscriberId, p_subscription_id: subscriptionId });

export const dueAlerts = (config: AlertsConfig) => rpc<DueAlert[]>(config, "alert_due");

export const markNotified = (config: AlertsConfig, ids: string[], until: string) =>
  rpc<null>(config, "alert_mark", { p_ids: ids, p_until: until });
