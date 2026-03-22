import { Module } from '@nestjs/common';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { MAIL_PORT } from './mail.port';
import { NodemailerMailAdapter } from './nodemailer-mail.adapter';

@Module({
  imports: [LoggerModule],
  providers: [
    NodemailerMailAdapter,
    {
      provide: MAIL_PORT,
      useExisting: NodemailerMailAdapter,
    },
  ],
  exports: [MAIL_PORT],
})
export class InfrastructureMailModule {}
