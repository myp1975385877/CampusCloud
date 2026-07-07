import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { HandoversService } from './handovers.service';
import {
  CreateHandoverDto,
  CompleteHandoverDto,
  ExecuteHandoverDto,
} from './dto/handover.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../common/decorators/current-user.decorator';

@Controller('handovers')
@UseGuards(JwtAuthGuard)
export class HandoversController {
  constructor(private handoversService: HandoversService) {}

  @Get('preview/:organizationId')
  getPreview(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.handoversService.getPreview(organizationId, user);
  }

  @Get('organization/:organizationId')
  findByOrg(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.handoversService.findByOrganization(organizationId, user);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.handoversService.findOne(id, user);
  }

  @Post('execute')
  execute(@Body() dto: ExecuteHandoverDto, @CurrentUser() user: JwtPayload) {
    return this.handoversService.execute(dto, user);
  }

  @Post()
  create(@Body() dto: CreateHandoverDto, @CurrentUser() user: JwtPayload) {
    return this.handoversService.create(dto, user);
  }

  @Patch(':id/complete')
  complete(
    @Param('id') id: string,
    @Body() dto: CompleteHandoverDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.handoversService.complete(id, dto, user);
  }
}
