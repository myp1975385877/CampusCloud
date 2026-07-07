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
import { AssessmentsService } from './assessments.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';
import type { JwtPayload } from '../common/decorators/current-user.decorator';
import {
  UpdateOrgSubmissionDto,
  CreateAwardDto,
} from './dto/assessment.dto';

@Controller('assessments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AssessmentsController {
  constructor(private assessmentsService: AssessmentsService) {}

  @Get('organization/:organizationId/cycles')
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  findOrgCycles(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.findOrgCycles(organizationId, user);
  }

  @Get('organization/:organizationId/cycles/:cycleId')
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  getOrgSubmission(
    @Param('organizationId') organizationId: string,
    @Param('cycleId') cycleId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.getOrgSubmission(organizationId, cycleId, user);
  }

  @Patch('submissions/:id/org')
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  updateOrgSubmission(
    @Param('id') id: string,
    @Body() dto: UpdateOrgSubmissionDto & { organizationId: string },
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.updateOrgSubmission(
      dto.organizationId,
      id,
      dto,
      user,
    );
  }

  @Post('submissions/:id/submit')
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  submitSelf(
    @Param('id') id: string,
    @Body() body: { organizationId: string },
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.submitOrgSelfAssessment(
      body.organizationId,
      id,
      user,
    );
  }

  @Post('submissions/:id/awards')
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  addAward(
    @Param('id') id: string,
    @Body() dto: CreateAwardDto & { organizationId: string },
    @CurrentUser() user: JwtPayload,
  ) {
    const { organizationId, ...award } = dto;
    return this.assessmentsService.addAward(organizationId, id, award, user);
  }

  @Delete('submissions/:id/awards/:awardId')
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  removeAward(
    @Param('id') id: string,
    @Param('awardId') awardId: string,
    @Query('organizationId') organizationId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.assessmentsService.removeAward(
      organizationId,
      id,
      awardId,
      user,
    );
  }
}
