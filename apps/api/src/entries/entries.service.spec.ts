import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EntriesService } from './entries.service.js';
import type { Entry, EntriesRepository } from './entries.repository.js';

const makeRepo = () => ({
  findAll: vi.fn(),
  findById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
});

const entry: Entry = {
  id: 1,
  game: {
    id: 1,
    title: 'Hollow Knight',
    releaseYear: 2017,
    genre: 'Metroidvania',
  },
  platform: 'PC',
  status: 'completed',
  score: 9,
  hoursPlayed: 40,
  startDate: '2026-01-10',
  endDate: '2026-02-01',
  notes: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('EntriesService', () => {
  let repo: ReturnType<typeof makeRepo>;
  let service: EntriesService;

  beforeEach(() => {
    repo = makeRepo();
    service = new EntriesService(repo as unknown as EntriesRepository);
  });

  describe('create', () => {
    test('rejects score when status is playing', () => {
      expect(() =>
        service.create({ title: 'Test', status: 'playing', score: 8 }),
      ).toThrow(BadRequestException);

      expect(repo.create).not.toHaveBeenCalled();
    });

    test('rejects endDate before startDate', () => {
      expect(() =>
        service.create({
          title: 'Test',
          status: 'playing',
          startDate: '2026-05-10',
          endDate: '2026-05-01',
        }),
      ).toThrow(BadRequestException);

      expect(repo.create).not.toHaveBeenCalled();
    });

    test('trims the title and defaults status to pending', () => {
      repo.create.mockResolvedValue(entry);

      service.create({ title: '  Hollow Knight  ' });

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Hollow Knight', status: 'pending' }),
      );
    });
  });

  describe('update', () => {
    test('rejects changing status to pending while a score is present', async () => {
      repo.findById.mockResolvedValue(entry);

      await expect(service.update(1, { status: 'pending' })).rejects.toThrow(
        BadRequestException,
      );

      expect(repo.update).not.toHaveBeenCalled();
    });

    test('rejects endDate before the current startDate', async () => {
      repo.findById.mockResolvedValue(entry);

      await expect(
        service.update(1, { endDate: '2025-12-31' }),
      ).rejects.toThrow(BadRequestException);

      expect(repo.update).not.toHaveBeenCalled();
    });

    test('throws NotFoundException when the entry does not exist', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.update(999, { score: 8 })).rejects.toThrow(
        NotFoundException,
      );
    });

    test('updates a valid partial payload', async () => {
      repo.findById.mockResolvedValue(entry);
      repo.update.mockResolvedValue({ ...entry, score: 10 });

      const result = await service.update(1, { score: 10 });

      expect(result).toEqual({ ...entry, score: 10 });
      expect(repo.update).toHaveBeenCalledWith(1, {
        score: 10,
        title: undefined,
      });
    });
  });

  describe('remove', () => {
    test('throws NotFoundException when the entry does not exist', async () => {
      repo.remove.mockResolvedValue(false);

      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    });

    test('resolves without a value when the entry is removed', async () => {
      repo.remove.mockResolvedValue(true);

      await expect(service.remove(1)).resolves.toBeUndefined();
      expect(repo.remove).toHaveBeenCalledWith(1);
    });
  });
});
