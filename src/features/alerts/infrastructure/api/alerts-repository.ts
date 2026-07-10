import type { SupabaseClient } from "@supabase/supabase-js";

type DbRow = Record<string, unknown>;

export type CommunityAlert = {
  id: string;
  title: string;
  body: string;
  severity: "info" | "warning" | "critical";
  alertType: string;
  authorName: string;
  createdAt: string;
};

const severityUiMap: Record<string, "High" | "Medium" | "Low"> = {
  critical: "High",
  warning: "Medium",
  info: "Low",
};

export function mapAlertSeverity(severity: string): "High" | "Medium" | "Low" {
  return severityUiMap[severity] ?? "Low";
}

export async function fetchActiveAlerts(
  supabase: SupabaseClient,
  communityId: string,
): Promise<CommunityAlert[]> {
  const { data, error } = await supabase
    .from("v_active_alerts")
    .select("*")
    .eq("community_id", communityId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => {
    const r = row as DbRow;
    return {
      id: r.id as string,
      title: r.title as string,
      body: r.body as string,
      severity: r.severity as CommunityAlert["severity"],
      alertType: r.alert_type as string,
      authorName: (r.author_name as string) ?? "Admin",
      createdAt: r.created_at as string,
    };
  });
}

export async function createCommunityAlert(
  supabase: SupabaseClient,
  input: {
    communityId: string;
    title: string;
    body: string;
    severity?: CommunityAlert["severity"];
    alertType?: string;
  },
) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("alerts")
    .insert({
      community_id: input.communityId,
      author_id: user.id,
      title: input.title,
      body: input.body,
      severity: input.severity ?? "warning",
      alert_type: input.alertType ?? "other",
      is_active: true,
    })
    .select("id")
    .single();

  if (error || !data) throw new Error(error?.message ?? "Failed to create alert");
  return { id: data.id as string };
}
