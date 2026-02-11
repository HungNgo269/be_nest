import { Injectable } from '@nestjs/common';
import { Snowflake, DeconstructedSnowflake } from '@sapphire/snowflake';

@Injectable()
export class SnowflakeService {
  private readonly snowflake: Snowflake;

  constructor() {
    const customEpoch = new Date('2024-01-01T00:00:00.000Z');
    this.snowflake = new Snowflake(BigInt(customEpoch.getTime()));
  }

  generate(): string {
    return this.snowflake.generate().toString();
  }

  deconstruct(id: string): DeconstructedSnowflake {
    return this.snowflake.deconstruct(BigInt(id));
  }
}
