-- games
CREATE TABLE games (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title text NOT NULL UNIQUE,
    release_year smallint CHECK (
        release_year BETWEEN 1950 AND 2100
    ),
    genre text,
    created_at timestamptz NOT NULL DEFAULT now()
);
-- entries
CREATE TABLE entries (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    game_id integer NOT NULL UNIQUE REFERENCES games(id) ON DELETE CASCADE,
    platform text,
    status text NOT NULL DEFAULT 'pending' CHECK (
        status IN ('pending', 'playing', 'completed', 'dropped')
    ),
    score smallint CHECK (
        score BETWEEN 1 AND 10
    ),
    hours_played numeric(6, 1) CHECK (hours_played >= 0),
    start_date date,
    end_date date,
    notes text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT valid_end_date CHECK (
        end_date IS NULL
        OR start_date IS NULL
        OR end_date >= start_date
    )
);
CREATE INDEX entries_status_idx ON entries (status);