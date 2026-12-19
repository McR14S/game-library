import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ENTRIES_REPOSITORY, type Status } from './entries.constants.js';
import { type Entry, type EntriesRepository } from './entries.repository.js';

@Injectable()
export class EntriesService {
  constructor(
    @Inject(ENTRIES_REPOSITORY)
    private readonly repo: EntriesRepository,
  ) {}

  findAll(filters: { status?: Status; q?: string }): Promise<Entry[]> {
    return this.repo.findAll(filters);
  }

  async findById(id: number): Promise<Entry> {
    const entry = await this.repo.findById(id);

    if (!entry) {
      throw new NotFoundException(`Entry #${id} not found`);
    }
    return entry;
  }
}
