import { Transform } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class ListNotificationsQueryDto {
  @IsOptional()
  @Transform(({ value }) => (value ? Number(value) : 8))
  @IsInt()
  @Min(1)
  @Max(20)
  limit = 8;
}
