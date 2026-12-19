import { Inject, Injectable } from '@nestjs/common';
import { Status } from './entries.constants.js';
import { PG_POOL } from '../database/database.constants.js';
import { Pool } from 'pg';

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

export interface EntriesRepository {
  findAll(filters: { status?: Status; q?: string }): Promise<Entry[]>;
  findById(id: number): Promise<Entry | null>;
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
}
