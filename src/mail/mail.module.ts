import { Module } from '@nestjs/common';
import { MailService } from './mail.service';
import { MailController } from './mail.controller';
import { PgmqModule } from 'src/pgmq/pgmq.module';
import { EmailNotificationWorker } from './email-notification.worker';

@Module({
  imports: [PgmqModule],
  controllers: [MailController],
  providers: [MailService, EmailNotificationWorker],
})
export class MailModule {}
