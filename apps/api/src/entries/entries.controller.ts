import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Entry } from './entries.repository.js';
import { EntriesService } from './entries.service.js';
import { ListEntriesQueryDto } from './dto/list-entries-query.dto.js';
import { CreateEntryDto } from './dto/create-entry.dto.js';

@Controller('entries')
export class EntriesController {
  constructor(private readonly entriesService: EntriesService) {}

  @Get()
  async findAll(@Query() filters: ListEntriesQueryDto): Promise<Entry[]> {
    return this.entriesService.findAll(filters);
  }

  @Get(':id')
  async findById(@Param('id', ParseIntPipe) id: number): Promise<Entry> {
    return this.entriesService.findById(id);
  }

  @Post()
  async create(@Body() input: CreateEntryDto): Promise<Entry> {
    return this.entriesService.create(input);
  }
}
