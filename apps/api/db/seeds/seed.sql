-- 1. Hollow Knight (completed)
INSERT INTO games (title, release_year, genre)
VALUES ('Hollow Knight', 2017, 'Metroidvania') ON CONFLICT (title) DO NOTHING;
INSERT INTO entries (
        game_id,
        platform,
        status,
        score,
        hours_played,
        start_date,
        end_date,
        notes
    )
SELECT id,
    'PC',
    'completed',
    9,
    40.5,
    '2026-01-10',
    '2026-02-01',
    'Great game.'
FROM games
WHERE title = 'Hollow Knight' ON CONFLICT (game_id) DO NOTHING;
-- 2. Elden Ring (completed)
INSERT INTO games (title, release_year, genre)
VALUES ('Elden Ring', 2022, 'Action RPG') ON CONFLICT (title) DO NOTHING;
INSERT INTO entries (
        game_id,
        platform,
        status,
        score,
        hours_played,
        start_date,
        end_date,
        notes
    )
SELECT id,
    'PS5',
    'completed',
    10,
    115.0,
    '2026-02-05',
    '2026-04-12',
    'Masterpiece open world.'
FROM games
WHERE title = 'Elden Ring' ON CONFLICT (game_id) DO NOTHING;
-- 3. Hades (playing)
INSERT INTO games (title, release_year, genre)
VALUES ('Hades', 2020, 'Roguelike') ON CONFLICT (title) DO NOTHING;
INSERT INTO entries (
        game_id,
        platform,
        status,
        score,
        hours_played,
        start_date,
        end_date,
        notes
    )
SELECT id,
    'Nintendo Switch',
    'playing',
    NULL,
    28.5,
    '2026-05-01',
    NULL,
    'Doing escape runs every night.'
FROM games
WHERE title = 'Hades' ON CONFLICT (game_id) DO NOTHING;
-- 4. Celeste (dropped)
INSERT INTO games (title, release_year, genre)
VALUES ('Celeste', 2018, 'Platformer') ON CONFLICT (title) DO NOTHING;
INSERT INTO entries (
        game_id,
        platform,
        status,
        score,
        hours_played,
        start_date,
        end_date,
        notes
    )
SELECT id,
    'PC',
    'dropped',
    7,
    6.5,
    '2026-06-10',
    NULL,
    'Too hard on Chapter 7, taking a long break.'
FROM games
WHERE title = 'Celeste' ON CONFLICT (game_id) DO NOTHING;
-- 5. Cyberpunk 2077 (pending)
INSERT INTO games (title, release_year, genre)
VALUES ('Cyberpunk 2077', 2020, 'RPG') ON CONFLICT (title) DO NOTHING;
INSERT INTO entries (
        game_id,
        platform,
        status,
        score,
        hours_played,
        start_date,
        end_date,
        notes
    )
SELECT id,
    'PC',
    'pending',
    NULL,
    0.0,
    NULL,
    NULL,
    'Waiting for the weekend to start.'
FROM games
WHERE title = 'Cyberpunk 2077' ON CONFLICT (game_id) DO NOTHING;