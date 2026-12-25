import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { EmailJobPayload } from './interfaces/email-job.interface';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter;
  private readonly from: string;

  constructor(private readonly configService: ConfigService) {
    const smtpUser = this.configService.get<string>('SMTP_USER');
    const smtpPass = this.configService.get<string>('SMTP_PASS');
    this.from = this.configService.getOrThrow<string>('MAIL_FROM');
    this.transporter = nodemailer.createTransport({
      host: this.configService.getOrThrow<string>('SMTP_HOST'),
      port: Number(this.configService.getOrThrow<string>('SMTP_PORT')),
      secure: this.configService.get<string>('SMTP_SECURE') === 'true',
      ...(smtpUser ? { auth: { user: smtpUser, pass: smtpPass } } : {}),
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }

  async sendEmail(job: EmailJobPayload): Promise<void> {
    const { subject, text, html } = this.renderTemplate(job);
    const info = await this.transporter.sendMail({
      from: this.from,
      to: job.to,
      subject,
      text,
      html,
    });
    this.logger.log(`Sent ${job.template} (messageId=${info.messageId})`);
  }

  private renderTemplate(job: EmailJobPayload) {
    switch (job.template) {
      case 'ASSIGNMENT_CREATED': {
        const { requesterName, resources, purpose, neededByDate, returnDate } =
          job.context;

        return {
          subject: `Polaris: New assignment request from ${requesterName}`,
          text: [
            `A new assignment request has been submitted.`,
            `Requester: ${requesterName}`,
            `Resources & quantities: ${resources}`,
            `Purpose: ${purpose}`,
            `Needed by: ${neededByDate}`,
            `Return date: ${returnDate}`,
          ].join('\n'),
          html: `
      <p>A new assignment request has been submitted.</p>
      <ul>
        <li><strong>Requester:</strong> ${requesterName}</li>
        <li><strong>Resources & quantities:</strong> ${resources}</li>
        <li><strong>Purpose:</strong> ${purpose}</li>
        <li><strong>Needed by:</strong> ${neededByDate}</li>
        <li><strong>Return date:</strong> ${returnDate}</li>
      </ul>
    `,
        };
      }
      case 'ASSIGNMENT_APPROVED':
        return {
          subject: `Polaris: Request #${job.context.requestId} approved`,
          text: `Your assignment request #${job.context.requestId} was approved.`,
          html: `<p>Your assignment request <strong>#${job.context.requestId}</strong> was approved.</p>`,
        };
      case 'ASSIGNMENT_REJECTED':
        return {
          subject: `Polaris: Request #${job.context.requestId} rejected`,
          text: `Your assignment request #${job.context.requestId} was rejected.`,
          html: `<p>Your assignment request <strong>#${job.context.requestId}</strong> was rejected.</p>`,
        };
      default:
        return {
          subject: `Polaris notification: ${job.template}`,
          text: JSON.stringify(job.context),
          html: `<pre>${JSON.stringify(job.context, null, 2)}</pre>`,
        };
    }
  }
}
