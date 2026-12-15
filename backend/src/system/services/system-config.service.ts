import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { SystemConfig } from '../model/system-config.model.js';
import { BaseService } from 'src/shared/base/base-service.js';
import { UpdateSystemConfigCommand } from '@app/contracts';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class SystemConfigService extends BaseService<SystemConfig> {
  private readonly logger = new Logger(SystemConfigService.name);

  constructor(
    @InjectModel(SystemConfig.name)
    systemConfigModel: Model<SystemConfig>,
    private readonly configService: ConfigService,
  ) {
    super(systemConfigModel);

    // only the first worker should initialize the config
    if (process.env.WORKER_NUMBER !== '0') {
      return;
    }
  }

  /** Returns the single config document, creating it with defaults on first read. */
  async get(): Promise<SystemConfig> {
    return this.objectModel
      .findOneAndUpdate(
        {},
        { $setOnInsert: { maintenanceMode: false, announcement: '' } },
        { upsert: true, new: true },
      )
      .lean();
  }

  async update(command: UpdateSystemConfigCommand): Promise<SystemConfig> {
    return this.objectModel
      .findOneAndUpdate({}, { $set: command }, { upsert: true, new: true })
      .lean();
  }
}
