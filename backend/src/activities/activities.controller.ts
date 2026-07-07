import {

  Controller,

  Get,

  Post,

  Patch,

  Delete,

  Body,

  Param,

  UseGuards,

} from '@nestjs/common';

import { ActivitiesService } from './activities.service';

import {

  CreateActivityDto,

  UpdateActivityDto,

  RegisterActivityDto,

  LeaveRequestDto,

  UpdateRegistrationDto,

  CheckInScanDto,

} from './dto/activity.dto';

import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

import { RolesGuard } from '../common/guards/roles.guard';

import { Roles } from '../common/decorators/roles.decorator';

import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../common/decorators/current-user.decorator';

import { Role } from '@prisma/client';



@Controller('activities')

export class ActivitiesController {

  constructor(private activitiesService: ActivitiesService) {}



  @Get('organization/:organizationId')

  findByOrg(@Param('organizationId') organizationId: string) {

    return this.activitiesService.findByOrganization(organizationId);

  }



  @Post('register')

  @UseGuards(JwtAuthGuard)

  register(

    @Body() dto: RegisterActivityDto,

    @CurrentUser('sub') userId: string,

  ) {

    return this.activitiesService.register(dto.activityId, userId);

  }



  @Post('checkin')

  @UseGuards(JwtAuthGuard)

  checkIn(

    @Body() dto: RegisterActivityDto,

    @CurrentUser('sub') userId: string,

  ) {

    return this.activitiesService.checkIn(dto.activityId, userId);

  }



  @Post('checkin/scan')

  @UseGuards(JwtAuthGuard)

  checkInScan(

    @Body() dto: CheckInScanDto,

    @CurrentUser('sub') userId: string,

  ) {

    return this.activitiesService.checkInByToken(dto.token, userId);

  }



  @Post('registrations/:id/leave')

  @UseGuards(JwtAuthGuard)

  requestLeave(

    @Param('id') id: string,

    @Body() dto: LeaveRequestDto,

    @CurrentUser('sub') userId: string,

  ) {

    return this.activitiesService.requestLeave(id, userId, dto);

  }



  @Post('registrations/:id/cancel')

  @UseGuards(JwtAuthGuard)

  cancelRegistration(

    @Param('id') id: string,

    @CurrentUser('sub') userId: string,

  ) {

    return this.activitiesService.cancelRegistration(id, userId);

  }



  @Patch('registrations/:id')

  @UseGuards(JwtAuthGuard, RolesGuard)

  @Roles(Role.ORG_ADMIN, Role.SCHOOL_ADMIN, Role.ADVISOR)

  updateRegistration(

    @Param('id') id: string,

    @Body() dto: UpdateRegistrationDto,

  ) {

    return this.activitiesService.updateRegistration(id, dto);

  }



  @Patch('registrations/:id/leave/approve')

  @UseGuards(JwtAuthGuard, RolesGuard)

  @Roles(Role.ORG_ADMIN, Role.SCHOOL_ADMIN, Role.ADVISOR)

  approveLeave(@Param('id') id: string) {

    return this.activitiesService.approveLeave(id);

  }



  @Patch('registrations/:id/leave/reject')

  @UseGuards(JwtAuthGuard, RolesGuard)

  @Roles(Role.ORG_ADMIN, Role.SCHOOL_ADMIN, Role.ADVISOR)

  rejectLeave(@Param('id') id: string) {

    return this.activitiesService.rejectLeave(id);

  }



  @Post()

  @UseGuards(JwtAuthGuard, RolesGuard)

  @Roles(Role.ORG_ADMIN, Role.SCHOOL_ADMIN)

  create(@Body() dto: CreateActivityDto, @CurrentUser() user: JwtPayload) {

    return this.activitiesService.create(dto, user);

  }



  @Get(':id/stats')

  getStats(@Param('id') id: string) {

    return this.activitiesService.getStats(id);

  }



  @Get(':id/registrations')

  getRegistrations(@Param('id') id: string) {

    return this.activitiesService.findRegistrations(id);

  }



  @Get(':id/my-registration')

  @UseGuards(JwtAuthGuard)

  getMyRegistration(

    @Param('id') id: string,

    @CurrentUser('sub') userId: string,

  ) {

    return this.activitiesService.findMyRegistration(id, userId);

  }



  @Get(':id/qrcode')

  @UseGuards(JwtAuthGuard, RolesGuard)

  @Roles(Role.ORG_ADMIN, Role.SCHOOL_ADMIN, Role.ADVISOR)

  getQrCode(@Param('id') id: string) {

    return this.activitiesService.getCheckInQrData(id);

  }



  @Get(':id')

  findOne(@Param('id') id: string) {

    return this.activitiesService.findOne(id);

  }



  @Patch(':id')

  @UseGuards(JwtAuthGuard, RolesGuard)

  @Roles(Role.ORG_ADMIN, Role.SCHOOL_ADMIN)

  update(@Param('id') id: string, @Body() dto: UpdateActivityDto, @CurrentUser() user: JwtPayload) {

    return this.activitiesService.update(id, dto, user);

  }



  @Delete(':id')

  @UseGuards(JwtAuthGuard, RolesGuard)

  @Roles(Role.ORG_ADMIN, Role.SCHOOL_ADMIN)

  remove(@Param('id') id: string) {

    return this.activitiesService.remove(id);

  }

}


