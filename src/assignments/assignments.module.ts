import { Module } from '@nestjs/common';
import { AssignmentsService } from './assignments.service';
import { AssignmentsController } from './assignments.controller';
import { DatabaseModule } from 'src/database/database.module';
import { PgmqModule } from 'src/pgmq/pgmq.module';

@Module({
  imports: [DatabaseModule, PgmqModule],
  controllers: [AssignmentsController],
  providers: [AssignmentsService],
})
export class AssignmentsModule {}
