import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { STATUSES, type Status } from '../entries.constants.js';

export class ListEntriesQueryDto {
  @IsOptional()
  @IsIn(STATUSES)
  status?: Status;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;
}
