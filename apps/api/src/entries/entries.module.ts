import { Module } from '@nestjs/common';
import { EntriesController } from './entries.controller.js';
import { EntriesService } from './entries.service.js';
import { ENTRIES_REPOSITORY } from './entries.constants.js';
import { PgEntriesRepository } from './entries.repository.js';

@Module({
  controllers: [EntriesController],
  providers: [
    EntriesService,
    { provide: ENTRIES_REPOSITORY, useClass: PgEntriesRepository },
  ],
})
export class EntriesModule {}
