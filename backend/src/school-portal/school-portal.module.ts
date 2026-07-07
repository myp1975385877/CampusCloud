import { Module } from '@nestjs/common';
import { SchoolPortalController } from './school-portal.controller';
import { SchoolPortalService } from './school-portal.service';
import { AnnouncementsModule } from '../announcements/announcements.module';
import { AssessmentsModule } from '../assessments/assessments.module';

@Module({
  imports: [AnnouncementsModule, AssessmentsModule],
  controllers: [SchoolPortalController],
  providers: [SchoolPortalService],
})
export class SchoolPortalModule {}