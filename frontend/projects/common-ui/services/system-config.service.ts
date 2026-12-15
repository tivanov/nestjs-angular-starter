import { Injectable } from '@angular/core';
import { BaseApiService } from '../base/base-api.service';
import { SystemConfigDto, UpdateSystemConfigCommand } from '@app/contracts';

@Injectable({ providedIn: 'root' })
export class SystemConfigService extends BaseApiService {
  get() {
    return this.http.get<SystemConfigDto>(`${this.env.apiUrl}/system-config`);
  }

  update(command: UpdateSystemConfigCommand) {
    return this.http.put<SystemConfigDto>(
      `${this.env.apiUrl}/system-config`,
      command,
    );
  }
}
