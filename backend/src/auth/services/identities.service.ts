import { Injectable } from '@nestjs/common';
import { BaseService } from '../../shared/base/base-service.js';
import {
  Model,
  PaginateModel,
  QueryFilter,
  PaginateResult,
  Query,
} from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { Identity, IdentityDocument } from '../model/identity.model.js';
import { GetIdentitiesQuery, IdentityProviderEnum } from '@app/contracts';
import { DeleteResult } from 'mongodb';

@Injectable()
export class IdentitiesService extends BaseService<Identity> {
  constructor(@InjectModel(Identity.name) model: Model<Identity>) {
    super(model);
  }

  async get(query: GetIdentitiesQuery): Promise<PaginateResult<Identity>> {
    const filter: QueryFilter<Identity> = {};

    if (query.uid) {
      filter.uid = query.uid;
    }

    if (query.userId) {
      filter.user = query.userId;
    }

    if (query.provider) {
      filter.provider = query.provider;
    }

    return await (this.objectModel as PaginateModel<Identity>).paginate(
      filter,
      this.getPaginationOptions(query),
    );
  }

  getValid(
    userId: string,
    provider: IdentityProviderEnum,
    version?: number,
  ): Promise<Identity> {
    const query: QueryFilter<IdentityDocument> = {
      user: userId,
      expirationDate: { $gte: new Date() },
      provider,
    };

    if (version) {
      query.version = version;
    }

    return this.objectModel.findOne(query).lean();
  }

  deleteForUser(userId: string): Query<DeleteResult, IdentityDocument> {
    return this.objectModel.deleteMany({ user: userId });
  }

  updateToken(
    id: string,
    token: string,
    refreshToken: string,
  ): Query<Identity, Identity> {
    return this.objectModel.findByIdAndUpdate(id, {
      $set: {
        token,
        refreshToken,
      },
    });
  }

  updateSecret(
    id: string,
    secret: any,
    changeVersion: boolean,
  ): Query<Identity, Identity> {
    const updCommand = {
      $set: {
        secret,
      },
    };
    if (changeVersion) {
      updCommand['$inc'] = { version: 1 };
    }

    return this.objectModel.findByIdAndUpdate(id, updCommand, {
      new: true,
      lean: true,
    });
  }
}
