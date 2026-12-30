import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CircuitBreakersService } from '../services/circuit-breakers.service.js';
import {
  GetCircuitBreakersQuery,
  SetNextAttemptTimeCommand,
  UserRoleEnum,
  PagedListDto,
  CircuitBreakerDto,
} from '@app/contracts';
import { Roles } from 'src/auth/decorators/roles.decorator.js';
import { JwtGuard } from 'src/auth/guards/jwt.guard.js';
import { RolesGuard } from 'src/auth/guards/roles-guard.js';
import { CircuitBreakerMappers } from '../mappers/circuit-breaker.mappers.js';

@Controller('circuit-breakers')
@UseGuards(JwtGuard, RolesGuard)
@Roles(UserRoleEnum.Admin)
export class CircuitBreakersController {
  constructor(
    private readonly circuitBreakersService: CircuitBreakersService,
  ) {}

  @Get()
  async get(
    @Query() query: GetCircuitBreakersQuery,
  ): Promise<PagedListDto<CircuitBreakerDto>> {
    return CircuitBreakerMappers.toDtosPaged(
      await this.circuitBreakersService.get(query),
    );
  }

  @Get(':id')
  async getById(@Param('id') id: string): Promise<string | CircuitBreakerDto> {
    return CircuitBreakerMappers.toDto(
      await this.circuitBreakersService.expectEntityExists(id),
    );
  }

  @Post(':id/reset')
  async reset(@Param('id') id: string): Promise<void> {
    const circuitBreaker =
      await this.circuitBreakersService.expectEntityExists(id);
    await this.circuitBreakersService.reset(
      circuitBreaker.operation,
      circuitBreaker.resourceId,
    );
  }

  @Post(':id/open')
  async open(@Param('id') id: string): Promise<string | CircuitBreakerDto> {
    return CircuitBreakerMappers.toDto(
      await this.circuitBreakersService.open(id),
    );
  }

  @Post(':id/set-next-attempt-time')
  async setNextAttemptTime(
    @Param('id') id: string,
    @Body() command: SetNextAttemptTimeCommand,
  ): Promise<string | CircuitBreakerDto> {
    return CircuitBreakerMappers.toDto(
      await this.circuitBreakersService.setNextAttemptTime(
        id,
        new Date(command.nextAttemptTime),
      ),
    );
  }
}
