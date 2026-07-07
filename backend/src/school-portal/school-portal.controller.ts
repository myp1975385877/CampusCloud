import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { SchoolPortalService } from './school-portal.service';
import { AssessmentsService } from '../assessments/assessments.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role, NewsStatus } from '@prisma/client';
import type { JwtPayload } from '../common/decorators/current-user.decorator';
import {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
} from '../announcements/dto/announcement.dto';
import {
  CreateAssessmentCycleDto,
  UpdateAssessmentCycleDto,
  ReviewSubmissionDto,
} from '../assessments/dto/assessment.dto';

@Controller('school-portal')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN)
export class SchoolPortalController {
  constructor(
    private schoolPortalService: SchoolPortalService,
    private assessmentsService: AssessmentsService,
  ) {}

  @Get(':schoolId/activities')
  getActivities(
    @Param('schoolId') schoolId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.getActivities(schoolId, user);
  }

  @Get(':schoolId/members')
  getMembers(
    @Param('schoolId') schoolId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.getMembers(schoolId, user);
  }

  @Get(':schoolId/members/stats')
  getMemberStats(
    @Param('schoolId') schoolId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.getMemberStats(schoolId, user);
  }

  @Get(':schoolId/advisors')
  getAdvisors(
    @Param('schoolId') schoolId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.getAdvisors(schoolId, user);
  }

  @Get(':schoolId/news')
  getNews(
    @Param('schoolId') schoolId: string,
    @Query('status') status: NewsStatus | undefined,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.getNews(schoolId, status, user);
  }

  @Get(':schoolId/handovers/rosters')
  getHandoverRosters(
    @Param('schoolId') schoolId: string,
    @Query('organizationId') organizationId: string | undefined,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.getHandoverRosters(
      schoolId,
      organizationId,
      user,
    );
  }

  @Get(':schoolId/handovers')
  getHandovers(
    @Param('schoolId') schoolId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.getHandovers(schoolId, user);
  }

  @Get(':schoolId/organizations/pending')
  getPendingOrganizations(
    @Param('schoolId') schoolId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.getPendingOrganizations(schoolId, user);
  }

  @Patch('activities/:id/review')
  reviewActivity(
    @Param('id') id: string,
    @Body() body: { approve: boolean },
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.reviewActivity(id, body.approve, user);
  }

  @Patch('news/:id/review')
  reviewNews(
    @Param('id') id: string,
    @Body() body: { approve: boolean },
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.reviewNews(id, body.approve, user);
  }

  @Get(':schoolId/announcements')
  getAnnouncements(
    @Param('schoolId') schoolId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.getAnnouncements(schoolId, user);
  }

  @Post(':schoolId/announcements')
  createAnnouncement(
    @Param('schoolId') schoolId: string,
    @Body() dto: CreateAnnouncementDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.createAnnouncement(schoolId, dto, user);
  }

  @Patch(':schoolId/announcements/:id')
  updateAnnouncement(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: UpdateAnnouncementDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.updateAnnouncement(
      schoolId,
      id,
      dto,
      user,
    );
  }

  @Delete(':schoolId/announcements/:id')
  deleteAnnouncement(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.schoolPortalService.deleteAnnouncement(schoolId, id, user);
  }

  @Get(':schoolId/assessments/cycles')
  getAssessmentCycles(
    @Param('schoolId') schoolId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.findCycles(schoolId, user);
  }

  @Post(':schoolId/assessments/cycles')
  createAssessmentCycle(
    @Param('schoolId') schoolId: string,
    @Body() dto: CreateAssessmentCycleDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.createCycle(schoolId, dto, user);
  }

  @Patch(':schoolId/assessments/cycles/:cycleId')
  updateAssessmentCycle(
    @Param('schoolId') schoolId: string,
    @Param('cycleId') cycleId: string,
    @Body() dto: UpdateAssessmentCycleDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.updateCycle(schoolId, cycleId, dto, user);
  }

  @Post(':schoolId/assessments/cycles/:cycleId/activate')
  activateAssessmentCycle(
    @Param('schoolId') schoolId: string,
    @Param('cycleId') cycleId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.activateCycle(schoolId, cycleId, user);
  }

  @Get(':schoolId/assessments/cycles/:cycleId/submissions')
  getAssessmentSubmissions(
    @Param('schoolId') schoolId: string,
    @Param('cycleId') cycleId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.getCycleSubmissions(schoolId, cycleId, user);
  }

  @Post(':schoolId/assessments/cycles/:cycleId/refresh')
  refreshAssessmentScores(
    @Param('schoolId') schoolId: string,
    @Param('cycleId') cycleId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.refreshCycleScores(schoolId, cycleId, user);
  }

  @Post(':schoolId/assessments/cycles/:cycleId/publish')
  publishAssessmentCycle(
    @Param('schoolId') schoolId: string,
    @Param('cycleId') cycleId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.publishCycle(schoolId, cycleId, user);
  }

  @Patch(':schoolId/assessments/submissions/:id/college-review')
  collegeReviewSubmission(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: ReviewSubmissionDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.collegeReview(schoolId, id, dto, user);
  }

  @Patch(':schoolId/assessments/submissions/:id/school-confirm')
  schoolConfirmSubmission(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: ReviewSubmissionDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.schoolConfirm(schoolId, id, dto, user);
  }

  @Get(':schoolId/assessments/submissions/:id/report')
  getAssessmentReport(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
  ) {
    return this.assessmentsService.getSubmissionReport(schoolId, id);
  }
}
