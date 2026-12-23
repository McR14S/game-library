import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Status } from './entries.constants.js';
import { PG_POOL } from '../database/database.constants.js';
import { Pool } from 'pg';

type PgError = {
  code?: string;
  constraint?: string;
};

export interface Entry {
  id: number;
  game: {
    id: number;
    title: string;
    releaseYear: number | null;
    genre: string | null;
  };
  platform: string | null;
  status: Status;
  score: number | null;
  hoursPlayed: number | null;
  startDate: string | null; // "YYYY-MM-DD"
  endDate: string | null; // "YYYY-MM-DD"
  notes: string | null;
  createdAt: string; // ISO
  updatedAt: string; // ISO
}

export type CreateEntryInput = {
  title: string;
  status: Status;
  releaseYear?: number | null;
  genre?: string | null;
  platform?: string | null;
  score?: number | null;
  hoursPlayed?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  notes?: string | null;
};

export type UpdateEntryInput = Partial<CreateEntryInput>;

type EntryRow = {
  id: number;
  platform: string | null;
  status: Status;
  score: number | null;
  hours_played: string | null;
  start_date: Date | null;
  end_date: Date | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
  game_id: number;
  title: string;
  release_year: number | null;
  genre: string | null;
};

function mapPgError(error: unknown): unknown {
  const pgError = error as PgError;

  switch (pgError?.code) {
    case '23505':
      return new ConflictException('Game is already in the library');
    case '23514':
      if (pgError.constraint === 'valid_end_date') {
        return new BadRequestException('End date cannot be before start date');
      }
      return new BadRequestException('Invalid entry data');
    case '23502':
      return new BadRequestException('Missing required field');
    case '22P02':
      return new BadRequestException('Invalid value');
    default:
      return error instanceof Error
        ? error
        : new Error('Unexpected database error');
  }
}

function toDateOnly(values: Date | null): string | null {
  if (values === null) {
    return null;
  }

  const year = values.getFullYear();
  const month = String(values.getMonth() + 1).padStart(2, '0');
  const day = String(values.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

const ENTRY_SELECT = `
  SELECT e.id, e.platform, e.status, e.score, e.hours_played,
         e.start_date, e.end_date, e.notes, e.created_at, e.updated_at,
         g.id AS game_id, g.title, g.release_year, g.genre
  FROM entries e
  JOIN games g ON g.id = e.game_id
`;

const GAME_UPSERT = `
INSERT INTO games (title, release_year, genre)
VALUES ($1, $2, $3)
ON CONFLICT (title) DO UPDATE SET
  release_year = COALESCE(EXCLUDED.release_year, games.release_year),
  genre = COALESCE(EXCLUDED.genre, games.genre)
RETURNING id;
`;

const ENTRY_INSERT = `
INSERT INTO entries (
  game_id, platform, status, score, hours_played,
  start_date, end_date, notes
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
RETURNING id;
`;

const GAME_UPDATE = `UPDATE games SET
  title = COALESCE($2, title),
  release_year = COALESCE($3, release_year),
  genre = COALESCE($4, genre)
WHERE id = (SELECT game_id FROM entries WHERE id = $1)`;

const ENTRY_UPDATE = `UPDATE entries SET
  platform = COALESCE($2, platform),
  status = COALESCE($3, status),
  score = COALESCE($4, score),
  hours_played = COALESCE($5, hours_played),
  start_date = COALESCE($6, start_date),
  end_date = COALESCE($7, end_date),
  notes = COALESCE($8, notes),
  updated_at = now()
WHERE id = $1`;

export interface EntriesRepository {
  findAll(filters: { status?: Status; q?: string }): Promise<Entry[]>;
  findById(id: number): Promise<Entry | null>;
  create(input: CreateEntryInput): Promise<Entry>;
  remove(id: number): Promise<boolean>;
  update(id: number, input: UpdateEntryInput): Promise<Entry | null>;
}

@Injectable()
export class PgEntriesRepository implements EntriesRepository {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  private mapRow(row: EntryRow): Entry {
    return {
      id: row.id,
      game: {
        id: row.game_id,
        title: row.title,
        releaseYear: row.release_year,
        genre: row.genre,
      },
      platform: row.platform,
      status: row.status,
      score: row.score,
      hoursPlayed: row.hours_played === null ? null : Number(row.hours_played),
      startDate: toDateOnly(row.start_date), // "YYYY-MM-DD"
      endDate: toDateOnly(row.end_date), // "YYYY-MM-DD"
      notes: row.notes,
      createdAt: row.created_at.toISOString(), // ISO
      updatedAt: row.updated_at.toISOString(),
    };
  }

  async findAll(filters: { status?: Status; q?: string }): Promise<Entry[]> {
    const { rows } = await this.pool.query<EntryRow>(
      `${ENTRY_SELECT}
        WHERE ($1::text IS NULL OR e.status = $1)
        AND ($2::text IS NULL OR g.title ILIKE '%' || $2 || '%')
        ORDER BY e.updated_at DESC
        `,
      [filters.status ?? null, filters.q ?? null],
    );

    return rows.map((row) => this.mapRow(row));
  }

  async findById(id: number): Promise<Entry | null> {
    const { rows } = await this.pool.query<EntryRow>(
      `${ENTRY_SELECT}
        WHERE e.id = $1
      `,
      [id],
    );
    const row = rows[0];
    return row ? this.mapRow(row) : null;
  }

  async create(input: CreateEntryInput): Promise<Entry> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      const resGame = await client.query(GAME_UPSERT, [
        input.title,
        input.releaseYear ?? null,
        input.genre ?? null,
      ]);
      const gameId = resGame.rows[0].id;

      const resEntry = await client.query(ENTRY_INSERT, [
        gameId,
        input.platform ?? null,
        input.status,
        input.score ?? null,
        input.hoursPlayed ?? null,
        input.startDate ?? null,
        input.endDate ?? null,
        input.notes ?? null,
      ]);
      const entryId = resEntry.rows[0].id;

      const resfile = await client.query(
        `${ENTRY_SELECT}
        WHERE e.id = $1`,
        [entryId],
      );

      await client.query('COMMIT');
      return this.mapRow(resfile.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw mapPgError(error);
    } finally {
      client.release();
    }
  }

  async remove(id: number): Promise<boolean> {
    const { rows } = await this.pool.query<{ id: number }>(
      `DELETE FROM entries WHERE id = $1 RETURNING id`,
      [id],
    );

    return rows.length > 0;
  }

  async update(id: number, input: UpdateEntryInput): Promise<Entry | null> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      await client.query(GAME_UPDATE, [
        id,
        input.title ?? null,
        input.releaseYear ?? null,
        input.genre ?? null,
      ]);

      await client.query(ENTRY_UPDATE, [
        id,
        input.platform ?? null,
        input.status ?? null,
        input.score ?? null,
        input.hoursPlayed ?? null,
        input.startDate ?? null,
        input.endDate ?? null,
        input.notes ?? null,
      ]);

      const { rows } = await client.query<EntryRow>(
        `${ENTRY_SELECT}
       WHERE e.id = $1`,
        [id],
      );

      if (rows.length === 0) {
        await client.query('ROLLBACK');
        return null;
      }

      await client.query('COMMIT');
      return this.mapRow(rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      throw mapPgError(error);
    } finally {
      client.release();
    }
  }
}
