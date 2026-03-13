import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export enum SearchType {
  POST = 'post',
  USER = 'user',
  ALL = 'all',
}

export class SearchDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'john',
    description: 'Keyword to search in posts/users',
  })
  query: string;

  @IsOptional()
  @IsEnum(SearchType)
  @ApiPropertyOptional({
    enum: SearchType,
    default: SearchType.ALL,
    description: 'Search target',
  })
  type?: SearchType = SearchType.ALL;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({
    example: 1,
    default: 1,
    minimum: 1,
    description: 'Result page',
  })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  @ApiPropertyOptional({
    example: 10,
    default: 10,
    minimum: 1,
    maximum: 50,
    description: 'Items per page',
  })
  limit?: number = 10;
}
