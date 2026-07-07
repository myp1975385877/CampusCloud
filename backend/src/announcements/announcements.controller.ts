import { Controller, Get, Param, Query } from '@nestjs/common';
import { AnnouncementsService } from './announcements.service';

@Controller('announcements')
export class AnnouncementsController {
  constructor(private announcementsService: AnnouncementsService) {}

  @Get('public/school/:schoolId')
  findPublishedBySchool(
    @Param('schoolId') schoolId: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    const p = Math.max(1, parseInt(page ?? '1', 10) || 1);
    const ps = Math.min(50, Math.max(1, parseInt(pageSize ?? '15', 10) || 15));
    return this.announcementsService.findPublishedPage(schoolId, p, ps);
  }

  @Get('public/:id')
  async findOnePublic(@Param('id') id: string) {
    const item = await this.announcementsService.findOnePublic(id);
    if (!item) return { message: '公告不存在或未发布' };
    return item;
  }
}
