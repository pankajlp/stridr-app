import { supabase } from '@/lib/supabase';

/**
 * User-safety layer over Supabase: blocking other athletes and reporting
 * content. Every function no-ops gracefully when Supabase isn't configured or
 * nobody is signed in, matching the pattern in social.ts.
 */

export type ReportTargetType = 'activity' | 'comment' | 'user';

export type ReportTarget = {
  type: ReportTargetType;
  id: string;
  /** The author being reported, when known (used for reviewer context). */
  userId?: string;
  /** Human label for the confirmation sheet, e.g. "this activity". */
  label: string;
};

/** Reasons offered in the report sheet. */
export const REPORT_REASONS = [
  'Spam or misleading',
  'Harassment or bullying',
  'Nudity or sexual content',
  'Violence or threats',
  'Hate speech',
  'Something else',
] as const;

export type BlockedAthlete = { id: string; displayName: string };

/** The athletes the current user has blocked, with display names. */
export async function getBlockedAthletes(myId: string): Promise<BlockedAthlete[]> {
  if (!supabase || !myId) return [];
  const { data: blocks } = await supabase
    .from('blocks')
    .select('blocked_id')
    .eq('blocker_id', myId);
  const ids = (blocks ?? []).map((b) => b.blocked_id as string);
  if (ids.length === 0) return [];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, display_name')
    .in('id', ids);
  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
  return ids.map((id) => ({ id, displayName: nameById.get(id) ?? 'Athlete' }));
}

/** The set of user IDs the current user has blocked. */
export async function getBlockedIds(myId: string): Promise<Set<string>> {
  if (!supabase || !myId) return new Set();
  const { data } = await supabase
    .from('blocks')
    .select('blocked_id')
    .eq('blocker_id', myId);
  return new Set((data ?? []).map((b) => b.blocked_id as string));
}

export async function blockUser(myId: string, targetId: string): Promise<void> {
  if (!supabase || !myId || myId === targetId) return;
  await supabase
    .from('blocks')
    .insert({ blocker_id: myId, blocked_id: targetId, created_at: Date.now() });
}

export async function unblockUser(myId: string, targetId: string): Promise<void> {
  if (!supabase || !myId) return;
  await supabase
    .from('blocks')
    .delete()
    .eq('blocker_id', myId)
    .eq('blocked_id', targetId);
}

export async function reportContent(
  myId: string,
  target: ReportTarget,
  reason: string
): Promise<void> {
  if (!supabase || !myId) return;
  const id = `rpt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await supabase.from('reports').insert({
    id,
    reporter_id: myId,
    target_type: target.type,
    target_id: target.id,
    reported_user_id: target.userId ?? null,
    reason,
    created_at: Date.now(),
  });
}
