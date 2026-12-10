import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { MigrationRunSourceEnum, MigrationStatusEnum } from '@app/contracts';
import { BaseEntity } from '../../shared/base/base-entity.js';

export type MigrationDocument = HydratedDocument<Migration>;

@Schema({ timestamps: true, collection: 'migrations' })
export class Migration extends BaseEntity {
  @Prop({ required: true })
  name: string;

  @Prop()
  description?: string;

  @Prop({
    type: String,
    required: true,
    enum: MigrationStatusEnum,
    default: MigrationStatusEnum.Pending,
  })
  status: MigrationStatusEnum;

  @Prop()
  transactional?: boolean;

  @Prop()
  reversible?: boolean;

  @Prop()
  appliedAt?: Date;

  /** Empty for startup and CLI runs. */
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User' })
  appliedBy?: Types.ObjectId;

  @Prop({ type: String, enum: MigrationRunSourceEnum })
  lastRunSource?: MigrationRunSourceEnum;

  @Prop()
  lastRunAt?: Date;

  @Prop()
  lastDurationMs?: number;

  @Prop()
  lastError?: string;
}

export const MigrationSchema = SchemaFactory.createForClass(Migration);

MigrationSchema.index({ name: 1 }, { unique: true });
