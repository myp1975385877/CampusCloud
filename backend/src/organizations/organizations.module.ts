import { Module } from '@nestjs/common';
import { OrganizationsService } from './organizations.service';
import { OrganizationsController } from './organizations.controller';
import { OrgCarouselService } from './org-carousel.service';

@Module({
  controllers: [OrganizationsController],
  providers: [OrganizationsService, OrgCarouselService],
  exports: [OrganizationsService, OrgCarouselService],
})
export class OrganizationsModule {}
