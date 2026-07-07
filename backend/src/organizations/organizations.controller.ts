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
import { existsSync, mkdirSync, readdirSync, unlinkSync } from 'fs';
import { extname, join } from 'path';
import type { Response } from 'express';
import { createReadStream } from 'fs';
import { OrganizationsService } from './organizations.service';
import { OrgCarouselService } from './org-carousel.service';
import {
  CreateOrganizationDto,
  UpdateOrganizationDto,
} from './dto/organization.dto';
import {
  CreateOrgCarouselSlideDto,
  UpdateOrgCarouselSlideDto,
  ReorderOrgCarouselSlidesDto,
} from './org-carousel.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '@prisma/client';

const imageFilter = (
  _req: Express.Request,
  file: Express.Multer.File,
  cb: (error: Error | null, acceptFile: boolean) => void,
) => {
  if (!file.mimetype.startsWith('image/')) {
    cb(new BadRequestException('仅支持图片格式'), false);
    return;
  }
  cb(null, true);
};

const logoStorage = diskStorage({
  destination: (req, _file, cb) => {
    const dir = join(process.cwd(), 'uploads', 'logos');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const orgId = req.params.id;
    const dir = join(process.cwd(), 'uploads', 'logos');
    if (existsSync(dir)) {
      for (const name of readdirSync(dir)) {
        if (name.startsWith(`${orgId}.`)) {
          unlinkSync(join(dir, name));
        }
      }
    }
    cb(null, `${orgId}${extname(file.originalname).toLowerCase() || '.png'}`);
  },
});

const carouselStorage = diskStorage({
  destination: (_req, _file, cb) => {
    const dir = join(process.cwd(), 'uploads', 'carousel');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    cb(null, `tmp-${Date.now()}${extname(file.originalname).toLowerCase() || '.jpg'}`);
  },
});

@Controller('organizations')
export class OrganizationsController {
  constructor(
    private orgsService: OrganizationsService,
    private carouselService: OrgCarouselService,
  ) {}

  @Get('site-preview/:organizationId')
  @UseGuards(JwtAuthGuard)
  getSitePreview(@Param('organizationId') organizationId: string) {
    return this.orgsService.getPublicPreview(organizationId);
  }

  @Get('public/:schoolId/:slug')
  findPublic(
    @Param('schoolId') schoolId: string,
    @Param('slug') slug: string,
  ) {
    return this.orgsService.findBySlug(schoolId, slug);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  findBySchool(@Query('schoolId') schoolId: string) {
    return this.orgsService.findBySchool(schoolId);
  }

  @Get(':id/logo')
  async getLogo(@Param('id') id: string, @Res() res: Response) {
    const file = await this.orgsService.getLogoFile(id);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    createReadStream(file.storagePath).pipe(res);
  }

  @Post(':id/logo')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  @UseInterceptors(
    FileInterceptor('logo', {
      limits: { fileSize: 2 * 1024 * 1024 },
      fileFilter: imageFilter,
      storage: logoStorage,
    }),
  )
  uploadLogo(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('请上传 Logo 图片');
    return this.orgsService.uploadLogo(id, file);
  }

  @Delete(':id/logo')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  removeLogo(@Param('id') id: string) {
    return this.orgsService.clearLogo(id);
  }

  @Get(':id/carousel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  listCarousel(@Param('id') id: string) {
    return this.carouselService.listSlides(id);
  }

  @Post(':id/carousel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  createCarouselSlide(
    @Param('id') id: string,
    @Body() dto: CreateOrgCarouselSlideDto,
  ) {
    return this.carouselService.createSlide(id, dto);
  }

  @Patch(':id/carousel/reorder')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  reorderCarousel(
    @Param('id') id: string,
    @Body() dto: ReorderOrgCarouselSlidesDto,
  ) {
    return this.carouselService.reorderSlides(id, dto.orderedIds);
  }

  @Patch(':id/carousel/:slideId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  updateCarouselSlide(
    @Param('id') id: string,
    @Param('slideId') slideId: string,
    @Body() dto: UpdateOrgCarouselSlideDto,
  ) {
    return this.carouselService.updateSlide(id, slideId, dto);
  }

  @Delete(':id/carousel/:slideId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  removeCarouselSlide(
    @Param('id') id: string,
    @Param('slideId') slideId: string,
  ) {
    return this.carouselService.deleteSlide(id, slideId);
  }

  @Get(':id/carousel/:slideId/image')
  async getCarouselImage(
    @Param('id') id: string,
    @Param('slideId') slideId: string,
    @Res() res: Response,
  ) {
    const file = await this.carouselService.getSlideImageFile(id, slideId);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    createReadStream(file.storagePath).pipe(res);
  }

  @Post(':id/carousel/:slideId/image')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: imageFilter,
      storage: carouselStorage,
    }),
  )
  uploadCarouselImage(
    @Param('id') id: string,
    @Param('slideId') slideId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('请上传轮播图片');
    return this.carouselService.uploadSlideImage(id, slideId, file);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.orgsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN)
  create(@Body() dto: CreateOrganizationDto) {
    return this.orgsService.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN, Role.ORG_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateOrganizationDto) {
    return this.orgsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN)
  remove(@Param('id') id: string) {
    return this.orgsService.remove(id);
  }
}
