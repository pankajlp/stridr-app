import { supabase } from '@/lib/supabase';
import { SportType } from '@/types';

/** Clubs: groups of athletes. MVP = create / join / leave / members. */

export type Club = {
  id: string;
  name: string;
  description: string;
  sport: SportType | 'all';
  creatorId: string;
  createdAt: number;
};

export type ClubSummary = Club & { joined: boolean; memberCount: number };

export type Member = { userId: string; name: string; isMe: boolean };

type Row = {
  id: string;
  name: string;
  description: string;
  sport: string;
  creator_id: string;
  created_at: number;
};

function mapClub(r: Row): Club {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    sport: r.sport as SportType | 'all',
    creatorId: r.creator_id,
    createdAt: Number(r.created_at),
  };
}

function rid(): string {
  return `club-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function listClubs(myId: string): Promise<ClubSummary[]> {
  if (!supabase) return [];
  const { data: rows } = await supabase
    .from('clubs')
    .select('*')
    .order('created_at', { ascending: false });
  const clubs = (rows ?? []).map((c) => mapClub(c as Row));
  if (clubs.length === 0) return [];

  const { data: members } = await supabase
    .from('club_members')
    .select('club_id, user_id')
    .in('club_id', clubs.map((c) => c.id));

  const countByClub = new Map<string, number>();
  const joined = new Set<string>();
  for (const m of members ?? []) {
    countByClub.set(m.club_id, (countByClub.get(m.club_id) ?? 0) + 1);
    if (m.user_id === myId) joined.add(m.club_id);
  }

  return clubs.map((c) => ({
    ...c,
    joined: joined.has(c.id),
    memberCount: countByClub.get(c.id) ?? 0,
  }));
}

export async function getClub(id: string): Promise<Club | null> {
  if (!supabase) return null;
  const { data } = await supabase.from('clubs').select('*').eq('id', id).maybeSingle();
  return data ? mapClub(data as Row) : null;
}

export async function getClubMembers(id: string, myId: string): Promise<Member[]> {
  if (!supabase) return [];
  const { data: members } = await supabase
    .from('club_members')
    .select('user_id, joined_at')
    .eq('club_id', id)
    .order('joined_at', { ascending: true });
  const rows = members ?? [];
  if (rows.length === 0) return [];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, display_name')
    .in('id', rows.map((r) => r.user_id));
  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
  return rows.map((r) => ({
    userId: r.user_id,
    name: nameById.get(r.user_id) ?? 'Athlete',
    isMe: r.user_id === myId,
  }));
}

export async function createClub(
  input: { name: string; description: string; sport: SportType | 'all' },
  userId: string
): Promise<string | null> {
  if (!supabase) return null;
  const id = rid();
  const { error } = await supabase.from('clubs').insert({
    id,
    name: input.name.trim() || 'Club',
    description: input.description.trim(),
    sport: input.sport,
    creator_id: userId,
    created_at: Date.now(),
  });
  if (error) throw error;
  // Creator auto-joins.
  await supabase
    .from('club_members')
    .upsert({ club_id: id, user_id: userId, joined_at: Date.now() }, { onConflict: 'club_id,user_id' });
  return id;
}

export async function joinClub(id: string, userId: string): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('club_members')
    .upsert({ club_id: id, user_id: userId, joined_at: Date.now() }, { onConflict: 'club_id,user_id' });
}

export async function leaveClub(id: string, userId: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('club_members').delete().eq('club_id', id).eq('user_id', userId);
}
