import {
  ContactRequestStatusEnum,
  ContactTypeEnum,
  type ContactRequestDto,
} from '@app/contracts';
import { buildBaseEntity } from './builders-common';

export function buildContactRequest(overrides: Partial<ContactRequestDto> = {}): ContactRequestDto {
  return {
    ...buildBaseEntity(),
    type: ContactTypeEnum.General,
    status: ContactRequestStatusEnum.New,
    name: 'Grace Hopper',
    email: 'grace@example.com',
    company: 'Navy',
    message: 'Hello, I would like to know more.',
    ...overrides,
  };
}
