import { BaseMapper } from 'src/shared/base/base-mapper.js';
import { SystemConfig } from '../model/system-config.model.js';
import { Types } from 'mongoose';
import { SystemConfigDto } from '@app/contracts';

export class SystemConfigMappers extends BaseMapper {
  public static toDto(
    source?: SystemConfig | Types.ObjectId,
  ): SystemConfigDto | string {
    if (!this.isValidDocument(source)) {
      return BaseMapper.objectIdToString(source);
    }

    const doc = source as SystemConfig;

    return {
      id: doc._id.toString(),
      maintenanceMode: doc.maintenanceMode ?? false,
      announcement: doc.announcement ?? '',
      createdAt: doc.createdAt?.toISOString(),
      updatedAt: doc.updatedAt?.toISOString(),
    };
  }
}
