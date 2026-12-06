import type {
  FocusGroupRun,
  PersonaProfile,
  RoleplayMessage,
  RoleplayScorecard,
  RoleplaySession,
  SurveyRun,
} from '../../../shared/types.js';
import { getDb } from './database.js';

export interface PersonaFilter {
  city?: string;
  hiringSegment?: string;
  accidentStage?: string;
  language?: string;
  healthInsurance?: string;
  search?: string;
}

export function listPersonas(filter: PersonaFilter = {}): PersonaProfile[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: string[] = [];

  if (filter.city && filter.city !== 'all') {
    clauses.push('city = ?');
    params.push(filter.city);
  }
  if (filter.hiringSegment && filter.hiringSegment !== 'all') {
    clauses.push('hiring_segment = ?');
    params.push(filter.hiringSegment);
  }
  if (filter.accidentStage && filter.accidentStage !== 'all') {
    clauses.push('accident_stage = ?');
    params.push(filter.accidentStage);
  }
  if (filter.language && filter.language !== 'all') {
    clauses.push('primary_language = ?');
    params.push(filter.language);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT payload FROM personas ${where} ORDER BY is_flagship DESC, created_at ASC`)
    .all(...params) as { payload: string }[];

  let result = rows.map((r) => JSON.parse(r.payload) as PersonaProfile);

  if (filter.healthInsurance && filter.healthInsurance !== 'all') {
    result = result.filter((p) => p.crashContext.healthInsurance === filter.healthInsurance);
  }
  if (filter.search && filter.search.trim()) {
    const q = filter.search.trim().toLowerCase();
    result = result.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.neighborhood.toLowerCase().includes(q) ||
        p.occupation.toLowerCase().includes(q) ||
        p.crashContext.corridor.toLowerCase().includes(q) ||
        p.crashContext.hospitalVisited.toLowerCase().includes(q) ||
        p.crashContext.legalFlags.some((f) => f.toLowerCase().includes(q)) ||
        p.backstory.toLowerCase().includes(q)
    );
  }

  return result;
}

export function getPersonaById(id: string): PersonaProfile | null {
  const db = getDb();
  const row = db.prepare('SELECT payload FROM personas WHERE id = ?').get(id) as
    | { payload: string }
    | undefined;
  return row ? (JSON.parse(row.payload) as PersonaProfile) : null;
}

export function getPersonasByIds(ids: string[]): PersonaProfile[] {
  if (ids.length === 0) return [];
  const db = getDb();
  const placeholders = ids.map(() => '?').join(', ');
  const rows = db
    .prepare(`SELECT payload FROM personas WHERE id IN (${placeholders})`)
    .all(...ids) as { payload: string }[];
  const byId = new Map<string, PersonaProfile>();
  for (const row of rows) {
    const p = JSON.parse(row.payload) as PersonaProfile;
    byId.set(p.id, p);
  }
  return ids.map((id) => byId.get(id)).filter((p): p is PersonaProfile => Boolean(p));
}

export function savePersonas(personas: PersonaProfile[]): void {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO personas (
      id, name, city, hiring_segment, accident_stage, primary_language, is_flagship, payload, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of personas) {
    stmt.run(
      p.id,
      p.name,
      p.city,
      p.psychometrics.hiringSegment,
      p.crashContext.accidentStage,
      p.primaryLanguage,
      p.isFlagship ? 1 : 0,
      JSON.stringify(p),
      p.createdAt
    );
  }
}

export function deletePersona(id: string): boolean {
  const db = getDb();
  const info = db.prepare('DELETE FROM personas WHERE id = ?').run(id);
  return Number(info.changes) > 0;
}

export function saveFocusGroupRun(run: FocusGroupRun): void {
  const db = getDb();
  db.prepare(`
    INSERT OR REPLACE INTO focus_group_runs (
      id, title, asset_type, mode, provider, model, payload, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    run.id,
    run.title,
    run.assetType,
    run.mode,
    run.provider,
    run.model,
    JSON.stringify(run),
    run.createdAt
  );
}

export function listFocusGroupRuns(): FocusGroupRun[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT payload FROM focus_group_runs ORDER BY created_at DESC LIMIT 40')
    .all() as { payload: string }[];
  return rows.map((r) => JSON.parse(r.payload) as FocusGroupRun);
}

export function getFocusGroupRunById(id: string): FocusGroupRun | null {
  const db = getDb();
  const row = db
    .prepare('SELECT payload FROM focus_group_runs WHERE id = ?')
    .get(id) as { payload: string } | undefined;
  return row ? (JSON.parse(row.payload) as FocusGroupRun) : null;
}

export function createRoleplaySessionRecord(session: Omit<RoleplaySession, 'messages'>): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO roleplay_sessions (
      id, persona_id, persona_name, persona_city, persona_language, mode, language_mode,
      provider, model, current_trust_score, initial_trust_score, status, scorecard_json,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    session.id,
    session.personaId,
    session.personaName,
    session.personaCity,
    session.personaLanguage,
    session.mode,
    session.languageMode,
    session.provider,
    session.model,
    session.currentTrustScore,
    session.initialTrustScore,
    session.status,
    session.scorecard ? JSON.stringify(session.scorecard) : null,
    session.createdAt,
    session.updatedAt
  );
}

export function addRoleplayMessage(msg: RoleplayMessage): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO roleplay_messages (
      id, session_id, role, content, english_translation, trust_score_after, trust_delta,
      internal_thought, addressed_concerns_json, missed_opportunities_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    msg.id,
    msg.sessionId,
    msg.role,
    msg.content,
    msg.englishTranslation ?? null,
    msg.trustScoreAfter ?? null,
    msg.trustDelta ?? null,
    msg.internalThought ?? null,
    msg.addressedConcerns ? JSON.stringify(msg.addressedConcerns) : null,
    msg.missedOpportunities ? JSON.stringify(msg.missedOpportunities) : null,
    msg.createdAt
  );
}

export function updateRoleplaySessionState(
  sessionId: string,
  updates: {
    currentTrustScore?: number;
    status?: 'active' | 'completed';
    scorecard?: RoleplayScorecard;
  }
): void {
  const db = getDb();
  const now = new Date().toISOString();
  if (updates.scorecard) {
    db.prepare(
      'UPDATE roleplay_sessions SET scorecard_json = ?, status = ?, updated_at = ? WHERE id = ?'
    ).run(JSON.stringify(updates.scorecard), updates.status ?? 'completed', now, sessionId);
  } else if (typeof updates.currentTrustScore === 'number') {
    db.prepare(
      'UPDATE roleplay_sessions SET current_trust_score = ?, updated_at = ? WHERE id = ?'
    ).run(updates.currentTrustScore, now, sessionId);
  }
}

export function getRoleplaySessionById(id: string): RoleplaySession | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM roleplay_sessions WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;

  const msgRows = db
    .prepare('SELECT * FROM roleplay_messages WHERE session_id = ? ORDER BY created_at ASC')
    .all(id) as Record<string, unknown>[];

  const messages: RoleplayMessage[] = msgRows.map((m) => ({
    id: String(m.id),
    sessionId: String(m.session_id),
    role: m.role as 'user' | 'twin' | 'system',
    content: String(m.content),
    englishTranslation: m.english_translation ? String(m.english_translation) : undefined,
    trustScoreAfter: m.trust_score_after != null ? Number(m.trust_score_after) : undefined,
    trustDelta: m.trust_delta != null ? Number(m.trust_delta) : undefined,
    internalThought: m.internal_thought ? String(m.internal_thought) : undefined,
    addressedConcerns: m.addressed_concerns_json
      ? (JSON.parse(String(m.addressed_concerns_json)) as string[])
      : undefined,
    missedOpportunities: m.missed_opportunities_json
      ? (JSON.parse(String(m.missed_opportunities_json)) as string[])
      : undefined,
    createdAt: String(m.created_at),
  }));

  return {
    id: String(row.id),
    personaId: String(row.persona_id),
    personaName: String(row.persona_name),
    personaCity: row.persona_city as RoleplaySession['personaCity'],
    personaLanguage: String(row.persona_language),
    mode: row.mode as RoleplaySession['mode'],
    languageMode: row.language_mode as RoleplaySession['languageMode'],
    provider: row.provider as RoleplaySession['provider'],
    model: String(row.model),
    currentTrustScore: Number(row.current_trust_score),
    initialTrustScore: Number(row.initial_trust_score),
    status: row.status as 'active' | 'completed',
    scorecard: row.scorecard_json
      ? (JSON.parse(String(row.scorecard_json)) as RoleplayScorecard)
      : undefined,
    messages,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listRoleplaySessions(): Omit<RoleplaySession, 'messages'>[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM roleplay_sessions ORDER BY updated_at DESC LIMIT 40')
    .all() as Record<string, unknown>[];

  return rows.map((row) => ({
    id: String(row.id),
    personaId: String(row.persona_id),
    personaName: String(row.persona_name),
    personaCity: row.persona_city as RoleplaySession['personaCity'],
    personaLanguage: String(row.persona_language),
    mode: row.mode as RoleplaySession['mode'],
    languageMode: row.language_mode as RoleplaySession['languageMode'],
    provider: row.provider as RoleplaySession['provider'],
    model: String(row.model),
    currentTrustScore: Number(row.current_trust_score),
    initialTrustScore: Number(row.initial_trust_score),
    status: row.status as 'active' | 'completed',
    scorecard: row.scorecard_json
      ? (JSON.parse(String(row.scorecard_json)) as RoleplayScorecard)
      : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }));
}

export function saveSurveyRun(run: SurveyRun): void {
  const db = getDb();
  db.prepare(`
    INSERT OR REPLACE INTO survey_runs (
      id, title, provider, model, payload, created_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `).run(run.id, run.title, run.provider, run.model, JSON.stringify(run), run.createdAt);
}

export function listSurveyRuns(): SurveyRun[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT payload FROM survey_runs ORDER BY created_at DESC LIMIT 40')
    .all() as { payload: string }[];
  return rows.map((r) => JSON.parse(r.payload) as SurveyRun);
}

export function getSurveyRunById(id: string): SurveyRun | null {
  const db = getDb();
  const row = db.prepare('SELECT payload FROM survey_runs WHERE id = ?').get(id) as
    | { payload: string }
    | undefined;
  return row ? (JSON.parse(row.payload) as SurveyRun) : null;
}
