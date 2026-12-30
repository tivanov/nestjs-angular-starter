import {
  Controller,
  UseGuards,
  Query,
  Get,
  Param,
  Patch,
} from '@nestjs/common';
import { JwtGuard } from '../../auth/guards/jwt.guard.js';
import {
  GetContactRequestQuery,
  UserRoleEnum,
  PagedListDto,
  ContactRequestDto,
} from '@app/contracts';
import { RolesGuard } from 'src/auth/guards/roles-guard.js';
import { Roles } from 'src/auth/decorators/roles.decorator.js';
import { ContactRequestMappers } from '../mappers/contact-request.mappers.js';
import { ContactRequestService } from '../services/contact-request.service.js';

@Controller('contact-request')
@UseGuards(JwtGuard, RolesGuard)
@Roles(UserRoleEnum.Admin)
export class ContactRequestController {
  constructor(private readonly contactRequest: ContactRequestService) {}

  @Get()
  public async get(
    @Query() query: GetContactRequestQuery,
  ): Promise<PagedListDto<ContactRequestDto>> {
    return ContactRequestMappers.toDtosPaged(
      await this.contactRequest.get(query),
    );
  }

  @Get(':id')
  public async getOne(@Param('id') id): Promise<string | ContactRequestDto> {
    return ContactRequestMappers.toDto(await this.contactRequest.getById(id));
  }

  @Patch(':id/mark-as-read')
  public async markAsRead(
    @Param('id') id: string,
  ): Promise<string | ContactRequestDto> {
    return ContactRequestMappers.toDto(
      await this.contactRequest.markAsRead(id),
    );
  }
}
