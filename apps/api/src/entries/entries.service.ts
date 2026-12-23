import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ENTRIES_REPOSITORY, type Status } from './entries.constants.js';
import { type Entry, type EntriesRepository } from './entries.repository.js';
import { CreateEntryDto } from './dto/create-entry.dto.js';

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

  create(input: CreateEntryDto): Promise<Entry> {
    const title = input.title.trim();
    const status = input.status ?? 'pending';

    if (title === '') {
      throw new BadRequestException('Title is required');
    }

    if (input.score != null && status !== 'completed' && status !== 'dropped') {
      throw new BadRequestException(
        'Score is only allowed when status is completed or dropped',
      );
    }

    if (input.startDate && input.endDate && input.endDate < input.startDate) {
      throw new BadRequestException('End date cannot be before start date');
    }

    return this.repo.create({
      ...input,
      title,
      status,
    });
  }
}
