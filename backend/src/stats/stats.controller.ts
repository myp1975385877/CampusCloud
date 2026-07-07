import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { StatsService } from './stats.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';
import type { JwtPayload } from '../common/decorators/current-user.decorator';

@Controller('stats')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StatsController {
  constructor(private statsService: StatsService) {}

  @Get('platform')
  @Roles(Role.PLATFORM_ADMIN)
  platform() {
    return this.statsService.getPlatformStats();
  }

  @Get('school/:schoolId')
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN)
  school(
    @Param('schoolId') schoolId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.statsService.getSchoolStats(schoolId, user);
  }

  @Get('organization/:organizationId')
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN, Role.ADVISOR)
  organization(@Param('organizationId') organizationId: string) {
    return this.statsService.getOrganizationStats(organizationId);
  }
}
