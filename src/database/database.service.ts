import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

@Injectable()
export class DatabaseService extends PrismaClient implements OnModuleInit {
  constructor(private readonly logger: MyLoggerService) {
    super();
    this.logger.setContext(DatabaseService.name);
  }

  onModuleInit = async () => {
    this.logger.log('Connecting to database');
    try {
      await this.$connect();
      this.logger.log('Database connected');
    } catch (error) {
      const stack = error instanceof Error ? error.stack : undefined;
      this.logger.error('Database connection failed', stack);
      throw error;
    }
  };
}
