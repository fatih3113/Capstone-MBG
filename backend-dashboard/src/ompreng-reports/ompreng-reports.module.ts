import { Module } from '@nestjs/common';
import { OmprengReportsController } from './ompreng-reports.controller';
import { OmprengReportsService } from './ompreng-reports.service';

@Module({
  controllers: [OmprengReportsController],
  providers: [OmprengReportsService],
})
export class OmprengReportsModule {}
