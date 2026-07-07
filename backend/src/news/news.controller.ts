import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { NewsService } from './news.service';
import { CreateNewsDto, UpdateNewsDto } from './dto/news.dto';
import {
  CreateNewsCategoryDto,
  UpdateNewsCategoryDto,
} from './dto/news-category.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@Controller('news')
export class NewsController {
  constructor(private newsService: NewsService) {}

  @Get('categories/organization/:organizationId')
  findCategories(@Param('organizationId') organizationId: string) {
    return this.newsService.findCategories(organizationId);
  }

  @Post('categories')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.ORG_ADMIN, Role.SCHOOL_ADMIN)
  createCategory(@Body() dto: CreateNewsCategoryDto) {
    return this.newsService.createCategory(dto);
  }

  @Patch('categories/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.ORG_ADMIN, Role.SCHOOL_ADMIN)
  updateCategory(@Param('id') id: string, @Body() dto: UpdateNewsCategoryDto) {
    return this.newsService.updateCategory(id, dto);
  }

  @Delete('categories/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.ORG_ADMIN, Role.SCHOOL_ADMIN)
  removeCategory(@Param('id') id: string) {
    return this.newsService.removeCategory(id);
  }

  @Get('public/organization/:organizationId')
  findPublicByOrg(
    @Param('organizationId') organizationId: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('category') category?: string,
  ) {
    return this.newsService.findPublicPaginated(
      organizationId,
      page ? parseInt(page, 10) : 1,
      pageSize ? parseInt(pageSize, 10) : 15,
      category || undefined,
    );
  }

  @Get('public/:id')
  findPublicOne(@Param('id') id: string) {
    return this.newsService.findPublicOne(id);
  }

  @Get('organization/:organizationId')
  findByOrg(
    @Param('organizationId') organizationId: string,
    @Query('published') published?: string,
  ) {
    return this.newsService.findByOrganization(
      organizationId,
      published === 'true',
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.newsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.ORG_ADMIN, Role.SCHOOL_ADMIN)
  create(@Body() dto: CreateNewsDto, @CurrentUser() user: JwtPayload) {
    return this.newsService.create(dto, user);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.ORG_ADMIN, Role.SCHOOL_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateNewsDto, @CurrentUser() user: JwtPayload) {
    return this.newsService.update(id, dto, user);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.ORG_ADMIN, Role.SCHOOL_ADMIN)
  remove(@Param('id') id: string) {
    return this.newsService.remove(id);
  }
}
