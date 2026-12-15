import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { BaseEntity } from 'src/shared/base/base-entity.js';

@Schema({
  timestamps: true,
})
export class SystemConfig extends BaseEntity {
  @Prop({ type: Boolean, default: false })
  maintenanceMode: boolean;

  @Prop({ type: String, maxlength: 500, default: '' })
  announcement: string;
}

export const SystemConfigSchema = SchemaFactory.createForClass(SystemConfig);
