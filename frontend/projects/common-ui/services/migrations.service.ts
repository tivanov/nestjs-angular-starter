import { Injectable } from '@angular/core';
import {
  MigrateCommand,
  MigrationDto,
  MigrationPlanDto,
  MigrationRunResultDto,
} from '@app/contracts';
import { Observable } from 'rxjs';
import { BaseApiService } from '../base/base-api.service';

@Injectable({ providedIn: 'root' })
export class MigrationsService extends BaseApiService {
  /** All migrations ordered by name. Not paged. */
  getAll(): Observable<MigrationDto[]> {
    return this.http.get<MigrationDto[]>(`${this.env.apiUrl}/migrations`);
  }

  /** Omit `target` (or pass null) to plan up to the latest migration. */
  getPlan(target?: string | null): Observable<MigrationPlanDto> {
    return this.http.get<MigrationPlanDto>(
      `${this.env.apiUrl}/migrations/plan`,
      { params: this.queryToParams({ target }) },
    );
  }

  migrate(command: MigrateCommand): Observable<MigrationRunResultDto> {
    return this.http.post<MigrationRunResultDto>(
      `${this.env.apiUrl}/migrations/migrate`,
      command,
    );
  }
}
