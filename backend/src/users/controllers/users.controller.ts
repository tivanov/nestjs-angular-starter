import { UsersService } from '../services/users.service.js';
import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Delete,
  Patch,
  UseInterceptors,
  UploadedFile,
  Req,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import { JwtGuard } from '../../auth/guards/jwt.guard.js';
import {
  CreateUserCommand,
  ErrorCode,
  GetUsersQuery,
  UpdateUserDataCommand,
  UpdateUserPasswordCommand,
  UpdateUserRoleCommand,
  UserRoleEnum,
  UserDto,
  PagedListDto,
} from '@app/contracts';
import { Roles } from 'src/auth/decorators/roles.decorator.js';
import { RolesGuard } from 'src/auth/guards/roles-guard.js';
import { FileInterceptor } from '@nestjs/platform-express';
import { join } from 'path';
import * as fs from 'fs/promises';
import { IAppConfig } from '../../../config/model.js';
import { ConfigService } from '@nestjs/config';
import sharp from 'sharp';
import { AppBadRequestException } from '../../shared/exceptions/app-bad-request-exception.js';
import { User } from '../model/user.model.js';
import { UserMappers } from '../mappers/user.mappers.js';
import { LoggedInUser } from '../../shared/decorators/logged-in-user.decorator.js';

@Controller('users')
export class UsersController {
  private readonly appConfig: IAppConfig;

  constructor(
    config: ConfigService,
    private usersService: UsersService,
  ) {
    this.appConfig = config.get('app');
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRoleEnum.Admin)
  public async create(
    @Body() createUserCommand: CreateUserCommand,
    @LoggedInUser() creator: User,
  ): Promise<string | UserDto> {
    const createdUser = await this.usersService.create(
      createUserCommand,
      creator._id,
    );
    return UserMappers.toDto(createdUser);
  }

  @Put(':id')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRoleEnum.Admin)
  public async update(
    @Param('id') userId: string,
    @Body() command: UpdateUserDataCommand,
  ): Promise<string | UserDto> {
    return UserMappers.toDto(
      await this.usersService.updateBasicData(userId, command),
    );
  }

  @Patch(':id/password')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRoleEnum.Admin)
  public async updatePassword(
    @Param('id') userId: string,
    @Body() command: UpdateUserPasswordCommand,
  ): Promise<string | UserDto> {
    return UserMappers.toDto(
      await this.usersService.updatePassword(userId, command),
    );
  }

  @Patch(':id/role')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRoleEnum.Admin)
  public async updateRole(
    @Param('id') userId: string,
    @Body() command: UpdateUserRoleCommand,
    @Req() req: { user: User },
  ): Promise<string | UserDto> {
    this.expectNotSelf(req.user, userId);
    return UserMappers.toDto(
      await this.usersService.updateRole(userId, command.role),
    );
  }

  @Post(':id/block')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRoleEnum.Admin)
  public async block(
    @Param('id') userId: string,
    @Req() req: { user: User },
  ): Promise<string | UserDto> {
    this.expectNotSelf(req.user, userId);
    return UserMappers.toDto(await this.usersService.setBlocked(userId, true));
  }

  @Post(':id/unblock')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRoleEnum.Admin)
  public async unblock(@Param('id') userId: string): Promise<string | UserDto> {
    return UserMappers.toDto(await this.usersService.setBlocked(userId, false));
  }

  @Delete(':id')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRoleEnum.Admin)
  public async delete(@Param('id') userId: string): Promise<string | UserDto> {
    return UserMappers.toDto(await this.usersService.deleteUser(userId));
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRoleEnum.Admin)
  public async get(
    @Query() query: GetUsersQuery,
  ): Promise<PagedListDto<UserDto>> {
    return UserMappers.toDtosPaged(await this.usersService.get(query));
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRoleEnum.Admin)
  public async getOne(@Param('id') id: string): Promise<string | UserDto> {
    return UserMappers.toDto(await this.usersService.getOneOrThrow(id));
  }

  @Put(':id/avatar')
  @UseGuards(JwtGuard, RolesGuard)
  @Roles(UserRoleEnum.Admin)
  @UseInterceptors(FileInterceptor('avatar'))
  async uploadFile(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 1000 * 1024 * 2 }),
          new FileTypeValidator({ fileType: 'image/*' }),
        ],
      }),
    )
    file: Express.Multer.File,
    @Param('id') id: string,
  ): Promise<{ avatar: string }> {
    const user = await this.usersService.expectEntityExists(
      id,
      ErrorCode.USER_NOT_FOUND,
    );

    const savePath = join(this.appConfig.uploadsDir, 'avatars');
    const fileFullPath = join(savePath, `${user._id}.webp`);
    const frontendPath = join('/uploads/avatars', `${user._id}.webp`);
    await fs.mkdir(savePath, { recursive: true });
    const compressedImageBuffer = await sharp(file.buffer)
      .webp({ quality: 75 })
      .toBuffer();
    await fs.writeFile(fileFullPath, compressedImageBuffer);

    await this.usersService.updateAvatar(id, frontendPath);

    return { avatar: frontendPath };
  }

  /** An admin must not lock themselves out or demote themselves. */
  private expectNotSelf(current: User, targetId: string) {
    if (current._id.toHexString() === targetId) {
      throw new AppBadRequestException(ErrorCode.CANNOT_MODIFY_SELF);
    }
  }
}
