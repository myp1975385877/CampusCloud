import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSchoolDto, UpdateSchoolDto } from './dto/school.dto';

@Injectable()
export class SchoolsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.school.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { organizations: true, users: true } } },
    });
  }

  findOne(id: string) {
    return this.prisma.school.findUnique({
      where: { id },
      include: {
        organizations: true,
        _count: { select: { users: true } },
      },
    });
  }

  findByCode(code: string) {
    return this.prisma.school.findUnique({
      where: { code },
      select: {
        id: true,
        name: true,
        code: true,
        logo: true,
        organizations: {
          where: { status: 'ACTIVE' },
          select: { id: true, name: true, slug: true, type: true, logo: true },
        },
      },
    });
  }

  async create(dto: CreateSchoolDto) {
    const exists = await this.prisma.school.findUnique({
      where: { code: dto.code },
    });
    if (exists) throw new ConflictException('School code already exists');

    return this.prisma.school.create({ data: dto });
  }

  async update(id: string, dto: UpdateSchoolDto) {
    await this.ensureExists(id);
    return this.prisma.school.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.ensureExists(id);
    return this.prisma.school.delete({ where: { id } });
  }

  private async ensureExists(id: string) {
    const school = await this.prisma.school.findUnique({ where: { id } });
    if (!school) throw new NotFoundException('School not found');
    return school;
  }
}
