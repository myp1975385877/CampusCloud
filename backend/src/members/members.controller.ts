import {

  Controller,

  Get,

  Post,

  Patch,

  Delete,

  Body,

  Param,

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

import { MembersService } from './members.service';

import {

  AddMemberDto,

  CreateMemberDto,

  UpdateMemberDto,

  ImportMembersDto,

  AssignRoleDto,

  ResetMemberPasswordDto,

} from './dto/member.dto';

import {

  CreateOrgDepartmentDto,

  UpdateOrgDepartmentDto,

  CreateOrgPositionDto,

  UpdateOrgPositionDto,

} from './dto/member-structure.dto';

import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

import { RolesGuard } from '../common/guards/roles.guard';

import { Roles } from '../common/decorators/roles.decorator';

import { Role } from '@prisma/client';

import { CurrentUser } from '../common/decorators/current-user.decorator';

import type { JwtPayload } from '../common/decorators/current-user.decorator';

import { Public } from '../common/decorators/public.decorator';



const imageFilter = (

  _req: Express.Request,

  file: Express.Multer.File,

  cb: (error: Error | null, acceptFile: boolean) => void,

) => {

  if (!file.mimetype.startsWith('image/')) {

    cb(new BadRequestException('仅支持图片格式') as unknown as Error, false);

    return;

  }

  cb(null, true);

};



const avatarStorage = diskStorage({

  destination: (_req, _file, cb) => {

    const dir = join(process.cwd(), 'uploads', 'avatars');

    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

    cb(null, dir);

  },

  filename: (_req, file, cb) => {

    cb(null, `tmp-${Date.now()}${extname(file.originalname).toLowerCase() || '.jpg'}`);

  },

});



@Controller('members')

@UseGuards(JwtAuthGuard)

export class MembersController {

  constructor(private membersService: MembersService) {}



  @Get('roles/permissions')

  getRolePermissions() {

    return this.membersService.getRolePermissions();

  }



  @Get('departments/organization/:organizationId')

  findDepartments(

    @Param('organizationId') organizationId: string,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.findDepartments(organizationId, user);

  }



  @Post('departments')

  createDepartment(

    @Body() dto: CreateOrgDepartmentDto,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.createDepartment(dto, user);

  }



  @Patch('departments/:id')

  updateDepartment(

    @Param('id') id: string,

    @Body() dto: UpdateOrgDepartmentDto,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.updateDepartment(id, dto, user);

  }



  @Delete('departments/:id')

  removeDepartment(

    @Param('id') id: string,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.removeDepartment(id, user);

  }



  @Get('positions/organization/:organizationId')

  findPositions(

    @Param('organizationId') organizationId: string,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.findPositions(organizationId, user);

  }



  @Post('positions')

  createPosition(

    @Body() dto: CreateOrgPositionDto,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.createPosition(dto, user);

  }



  @Patch('positions/:id')

  updatePosition(

    @Param('id') id: string,

    @Body() dto: UpdateOrgPositionDto,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.updatePosition(id, dto, user);

  }



  @Delete('positions/:id')

  removePosition(

    @Param('id') id: string,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.removePosition(id, user);

  }



  @Get('organization/:organizationId')

  findByOrg(

    @Param('organizationId') organizationId: string,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.findByOrganization(organizationId, user);

  }



  @Post('organization/:organizationId')

  create(

    @Param('organizationId') organizationId: string,

    @Body() dto: CreateMemberDto,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.createMember(organizationId, dto, user);

  }



  @Post('organization/:organizationId/by-user')

  addByUserId(

    @Param('organizationId') organizationId: string,

    @Body() dto: AddMemberDto,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.add(organizationId, dto, user);

  }



  @Post('import')

  importMembers(

    @Body() dto: ImportMembersDto,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.importMembers(dto, user);

  }



  @Patch(':id/role')

  assignRole(

    @Param('id') id: string,

    @Body() dto: AssignRoleDto,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.assignRole(id, dto, user);

  }



  @Patch(':id/reset-password')

  @UseGuards(RolesGuard)

  @Roles(Role.PLATFORM_ADMIN, Role.SCHOOL_ADMIN)

  resetPassword(

    @Param('id') id: string,

    @Body() dto: ResetMemberPasswordDto,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.resetMemberPassword(id, dto, user);

  }



  @Get('users/:userId/avatar')

  @Public()

  async getAvatar(@Param('userId') userId: string, @Res() res: Response) {

    const file = await this.membersService.getAvatarFile(userId);

    res.setHeader('Content-Type', file.mimeType);

    res.setHeader('Cache-Control', 'public, max-age=3600');

    createReadStream(file.storagePath).pipe(res);

  }



  @Post(':id/avatar')

  @UseInterceptors(

    FileInterceptor('avatar', {

      limits: { fileSize: 2 * 1024 * 1024 },

      fileFilter: imageFilter,

      storage: avatarStorage,

    }),

  )

  uploadAvatar(

    @Param('id') id: string,

    @UploadedFile() file: Express.Multer.File,

    @CurrentUser() user: JwtPayload,

  ) {

    if (!file) throw new BadRequestException('请上传个人照片');

    return this.membersService.uploadAvatar(id, file, user);

  }



  @Delete(':id/avatar')

  clearAvatar(@Param('id') id: string, @CurrentUser() user: JwtPayload) {

    return this.membersService.clearAvatar(id, user);

  }



  @Patch(':id')

  update(

    @Param('id') id: string,

    @Body() dto: UpdateMemberDto,

    @CurrentUser() user: JwtPayload,

  ) {

    return this.membersService.update(id, dto, user);

  }



  @Delete(':id')

  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {

    return this.membersService.remove(id, user);

  }

}

