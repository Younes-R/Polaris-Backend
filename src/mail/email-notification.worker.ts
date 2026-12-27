import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { QueueName } from 'src/pgmq/enums/queue-name.enum';
import { PGMQMessage } from 'src/pgmq/interfaces/pgmq-message.interface';
import { PgmqService } from 'src/pgmq/pgmq.service';
import { MailService } from './mail.service';
import { EmailJobPayload } from './interfaces/email-job.interface';

const MAX_ATTEMPTS = 5;
const VISIBILITY_TIMEOUT_SEC = 60;

@Injectable()
export class EmailNotificationWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailNotificationWorker.name);
  private isRunning = false;

  constructor(
    private readonly pgmqService: PgmqService,
    private readonly mailService: MailService,
  ) {}

  onModuleInit() {
    this.isRunning = true;
    void this.pollQueue();
    this.logger.log('Email notification worker started');
  }

  onModuleDestroy() {
    this.isRunning = false;
    this.logger.log('Email notification worker stopping');
  }

  private async pollQueue() {
    while (this.isRunning) {
      try {
        const messages = await this.pgmqService.read<EmailJobPayload>(
          QueueName.EMAIL_NOTIFICATIONS_QUEUE,
          VISIBILITY_TIMEOUT_SEC,
          1,
        );

        if (!messages || messages.length === 0) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
          continue;
        }

        await this.handleMessage(messages[0]);
      } catch (err) {
        this.logger.error('Email worker loop error', err);
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    }
  }

  private async handleMessage(msg: PGMQMessage<EmailJobPayload>) {
    const msgId = Number(msg.msg_id);

    if (msg.read_ct > MAX_ATTEMPTS) {
      this.logger.warn(
        `Archiving poison-pill email msg_id=${msgId} after ${msg.read_ct} reads`,
      );
      await this.pgmqService.archive(
        QueueName.EMAIL_NOTIFICATIONS_QUEUE,
        msgId,
      );
      return;
    }

    try {
      const stage = msg.message.stage ?? 'ADMIN_REVIEW';
      await this.mailService.sendEmail({
        ...msg.message,
        to: msg.message.recipientEmail ?? msg.message.to,
        stage,
        context: { ...msg.message.context, stage },
      });
      await this.pgmqService.delete(QueueName.EMAIL_NOTIFICATIONS_QUEUE, msgId);
    } catch (err) {
      this.logger.error(
        `SMTP send failed for msg_id=${msgId} (attempt ${msg.read_ct}/${MAX_ATTEMPTS})`,
        err,
      );
      // Leave in queue so pgmq visibility timeout releases it for retry.
    }
  }
}
