import { Injectable } from '@nestjs/common';
import { Snowflake, DeconstructedSnowflake } from '@sapphire/snowflake';

@Injectable()
export class SnowflakeService {
  private readonly snowflake: Snowflake;

  constructor() {
    // Epoch nên cố định, đừng dùng new Date() mỗi lần chạy lại app
    const customEpoch = new Date('2024-01-01T00:00:00.000Z');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
    this.snowflake = new Snowflake(BigInt(customEpoch.getTime()));
  }

  // Trả về String để Prisma lưu vào DB
  generate(): string {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
    return this.snowflake.generate().toString();
  }

  // Nhận String từ DB/API, convert sang BigInt để thư viện xử lý
  deconstruct(id: string): DeconstructedSnowflake {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
    return this.snowflake.deconstruct(BigInt(id));
  }
}
