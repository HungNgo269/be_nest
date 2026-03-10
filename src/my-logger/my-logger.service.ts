import { Injectable, ConsoleLogger, Scope } from '@nestjs/common';
import * as winston from 'winston';
import 'winston-daily-rotate-file';
import * as fs from 'fs';
import * as path from 'path';

@Injectable({ scope: Scope.TRANSIENT })
export class MyLoggerService extends ConsoleLogger {
  private winstonLogger: winston.Logger;

  constructor(context?: string) {
    super(context ?? MyLoggerService.name);

    const logsDir = path.join(process.cwd(), 'logs');
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }

    this.winstonLogger = winston.createLogger({
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json(),
      ),
      transports: [
        new winston.transports.DailyRotateFile({
          filename: path.join(logsDir, 'application-%DATE%.log'),
          datePattern: 'YYYY-MM-DD',
          zippedArchive: true,
          maxSize: '20m',
          maxFiles: '14d',
        }),
        new winston.transports.File({
          filename: path.join(logsDir, 'error.log'),
          level: 'error',
        }),
      ],
    });
  }

  log(message: any, context?: string) {
    super.log(message, context);
    this.winstonLogger.info(message, { context: context || this.context });
  }

  error(message: any, stack?: string, context?: string) {
    super.error(message, stack, context);
    this.winstonLogger.error(message, {
      context: context || this.context,
      stack,
    });
  }

  warn(message: any, context?: string) {
    if (context) {
      super.warn(message, context);
    } else {
      super.warn(message);
    }
    this.winstonLogger.warn(message, { context: context || this.context });
  }
}
