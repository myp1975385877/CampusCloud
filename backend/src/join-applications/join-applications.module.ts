import { Module } from '@nestjs/common';
import { JoinApplicationsService } from './join-applications.service';
import { JoinApplicationsController } from './join-applications.controller';
import { MembersModule } from '../members/members.module';

@Module({
  imports: [MembersModule],
  controllers: [JoinApplicationsController],
  providers: [JoinApplicationsService],
})
export class JoinApplicationsModule {}
