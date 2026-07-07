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
  UseInterceptors,
  UploadedFile,
  Res,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { existsSync, mkdirSync } from 'fs';
import { extname, join } from 'path';
import { randomUUID } from 'crypto';
import type { Response } from 'express';
import { createReadStream } from 'fs';
import { FilesService } from './files.service';
import { CreateFileDto, UpdateFileDto, UploadFileMetaDto } from './dto/file.dto';
import {
  CreateFileCategoryDto,
  UpdateFileCategoryDto,
} from './dto/file-category.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

const uploadStorage = diskStorage({
  destination: (req, _file, cb) => {
    const orgId = (req.body as { organizationId?: string }).organizationId ?? 'common';
    const dir = join(process.cwd(), 'uploads', orgId);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    cb(null, `${randomUUID()}${extname(file.originalname)}`);
  },
});

@Controller('files')
export class FilesController {
  constructor(private filesService: FilesService) {}

  @Get('public/organization/:organizationId')
  findPublicByOrg(
    @Param('organizationId') organizationId: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('categoryId') categoryId?: string,
    @Query('keyword') keyword?: string,
    @Query('term') term?: string,
  ) {
    return this.filesService.findPublicPaginated(
      organizationId,
      page ? parseInt(page, 10) : 1,
      pageSize ? parseInt(pageSize, 10) : 20,
      {
        categoryId: categoryId || undefined,
        keyword: keyword || undefined,
        term: term || undefined,
      },
    );
  }

  @Get('public/:id/download')
  async downloadPublic(@Param('id') id: string, @Res() res: Response) {
    const file = await this.filesService.getPublicDownloadableFile(id);
    res.setHeader('Content-Type', file.mimeType ?? 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    );
    createReadStream(file.storagePath!).pipe(res);
  }

  @Get('categories/organization/:organizationId')
  @UseGuards(JwtAuthGuard)
  findCategories(@Param('organizationId') organizationId: string) {
    return this.filesService.findCategories(organizationId);
  }

  @Post('categories')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  createCategory(@Body() dto: CreateFileCategoryDto) {
    return this.filesService.createCategory(dto);
  }

  @Patch('categories/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  updateCategory(@Param('id') id: string, @Body() dto: UpdateFileCategoryDto) {
    return this.filesService.updateCategory(id, dto);
  }

  @Delete('categories/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  removeCategory(@Param('id') id: string) {
    return this.filesService.removeCategory(id);
  }

  @Get('stats/organization/:organizationId')
  @UseGuards(JwtAuthGuard)
  getStats(@Param('organizationId') organizationId: string) {
    return this.filesService.getStats(organizationId);
  }

  @Get('organization/:organizationId')
  @UseGuards(JwtAuthGuard)
  findByOrg(
    @Param('organizationId') organizationId: string,
    @CurrentUser() user: JwtPayload,
    @Query('categoryId') categoryId?: string,
    @Query('archived') archived?: string,
    @Query('keyword') keyword?: string,
    @Query('term') term?: string,
  ) {
    return this.filesService.findByOrganization(organizationId, user, {
      categoryId: categoryId || undefined,
      archived: archived === 'true' ? true : archived === 'false' ? false : undefined,
      keyword: keyword || undefined,
      term: term || undefined,
    });
  }

  @Post('upload')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN, Role.MEMBER)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: uploadStorage,
      limits: { fileSize: 20 * 1024 * 1024 },
    }),
  )
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: UploadFileMetaDto,
    @CurrentUser('sub') userId: string,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    return this.filesService.createFromUpload(
      {
        organizationId: body.organizationId,
        schoolId: body.schoolId,
        categoryId: body.categoryId,
        description: body.description,
        archived: body.archived === true || (body.archived as unknown) === 'true',
        term: body.term,
        visibility: body.visibility,
      },
      file,
      userId,
    );
  }

  @Get(':id/download')
  @UseGuards(JwtAuthGuard)
  async downloadById(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Res() res: Response,
  ) {
    const file = await this.filesService.getDownloadableFile(id, user);
    res.setHeader('Content-Type', file.mimeType ?? 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    );
    createReadStream(file.storagePath!).pipe(res);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string) {
    return this.filesService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN, Role.MEMBER)
  create(@Body() dto: CreateFileDto, @CurrentUser('sub') userId: string) {
    return this.filesService.create(dto, userId);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateFileDto) {
    return this.filesService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  remove(@Param('id') id: string) {
    return this.filesService.remove(id);
  }
}
