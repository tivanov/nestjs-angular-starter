import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';
import { User } from '../../users/model/user.model.js';
import { Identity } from './identity.model.js';
import { BaseEntity } from '../../shared/base/base-entity.js';

@Schema({
  timestamps: true,
})
export class RefreshToken extends BaseEntity {
  @Prop({
    required: true,
    unique: true,
  })
  tokenHash: string;

  @Prop({
    required: true,
    default: false,
    index: true,
  })
  isRevoked: boolean;

  @Prop({
    required: true,
    expires: 0,
  })
  expiresAt: Date;

  @Prop({
    required: true,
  })
  ip: string;

  @Prop({
    required: true,
  })
  browser: string;

  @Prop({
    required: true,
  })
  country: string;

  @Prop({
    type: SchemaTypes.ObjectId,
    ref: User.name,
    required: true,
  })
  user: Types.ObjectId;

  @Prop({
    type: SchemaTypes.ObjectId,
    ref: Identity.name,
    required: true,
  })
  identity: Types.ObjectId;
}

export const RefreshTokenSchema = SchemaFactory.createForClass(RefreshToken);
