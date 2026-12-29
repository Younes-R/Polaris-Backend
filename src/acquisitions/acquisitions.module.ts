import { Module } from '@nestjs/common';
import { AcquisitionsService } from './acquisitions.service';
import { AcquisitionsController } from './acquisitions.controller';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [DatabaseModule],
  controllers: [AcquisitionsController],
  providers: [AcquisitionsService],
})
export class AcquisitionsModule {}
