import { BaseEntityDto } from './base-entity.dto.js';

export interface SystemConfigDto extends BaseEntityDto {
  /** Operational toggle admins can flip without a redeploy. */
  maintenanceMode: boolean;
  /** Free-text notice for admins and users. Empty when unset. */
  announcement: string;
}
