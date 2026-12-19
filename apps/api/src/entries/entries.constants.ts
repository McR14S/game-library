export const STATUSES = ['pending', 'playing', 'completed', 'dropped'] as const;

export type Status = (typeof STATUSES)[number];

export const ENTRIES_REPOSITORY = Symbol('ENTRIES_REPOSITORY');
