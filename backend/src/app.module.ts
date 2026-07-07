import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { SchoolsModule } from './schools/schools.module';
import { OrganizationsModule } from './organizations/organizations.module';
import { MembersModule } from './members/members.module';
import { ActivitiesModule } from './activities/activities.module';
import { NewsModule } from './news/news.module';
import { FilesModule } from './files/files.module';
import { HandoversModule } from './handovers/handovers.module';
import { NotificationsModule } from './notifications/notifications.module';
import { StatsModule } from './stats/stats.module';
import { SchoolPortalModule } from './school-portal/school-portal.module';
import { AnnouncementsModule } from './announcements/announcements.module';
import { AssessmentsModule } from './assessments/assessments.module';

import { JoinApplicationsModule } from './join-applications/join-applications.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    SchoolsModule,
    OrganizationsModule,
    MembersModule,
    ActivitiesModule,
    NewsModule,
    FilesModule,
    HandoversModule,
    NotificationsModule,
    StatsModule,
    AnnouncementsModule,
    AssessmentsModule,
    SchoolPortalModule,
    JoinApplicationsModule,
  ],
})
export class AppModule {}
