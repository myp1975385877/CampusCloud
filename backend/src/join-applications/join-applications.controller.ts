import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { JoinApplicationsService } from './join-applications.service';
import {
  SubmitJoinApplicationDto,
  ReviewJoinApplicationDto,
} from './dto/join-application.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../common/decorators/current-user.decorator';

@Controller('join-applications')
export class JoinApplicationsController {
  constructor(private joinService: JoinApplicationsService) {}

  @Post('public/:schoolId/:slug')
  submitPublic(
    @Param('schoolId') schoolId: string,
    @Param('slug') slug: string,
    @Body() dto: SubmitJoinApplicationDto,
  ) {
    return this.joinService.submitPublic(schoolId, slug, dto);
  }

  @Get('organization/:organizationId')
  @UseGuards(JwtAuthGuard)
  findByOrg(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.joinService.findByOrganization(organizationId, user);
  }

  @Patch(':id/approve')
  @UseGuards(JwtAuthGuard)
  approve(
    @Param('id') id: string,
    @Body() dto: ReviewJoinApplicationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.joinService.approve(id, user, dto);
  }

  @Patch(':id/reject')
  @UseGuards(JwtAuthGuard)
  reject(
    @Param('id') id: string,
    @Body() dto: ReviewJoinApplicationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.joinService.reject(id, user, dto);
  }
}
