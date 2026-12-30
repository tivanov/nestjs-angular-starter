
import { AfterViewInit, Component, inject } from '@angular/core';
import { ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { HasErrorDirective } from '../../../../../common-ui/directives/has-error.directive';
import { HasErrorRootDirective } from '../../../../../common-ui/directives/has-error-root.directive';
import { SystemConfigDto } from '@app/contracts';
import { finalize } from 'rxjs';
import { BaseEditComponent } from '../../../../../common-ui/base/base-edit.component';
import { CardComponent } from '../../core/components/card/card.component';
import { LoadErrorComponent } from '../../core/components/load-error/load-error.component';
import { SpinnerComponent } from '../../core/components/spinner/spinner.component';
import { SystemConfigService } from '../../../../../common-ui/services/system-config.service';

@Component({
  selector: 'app-system-settings',
  imports: [
    CardComponent,
    SpinnerComponent,
    LoadErrorComponent,
    MatFormFieldModule,
    ReactiveFormsModule,
    MatInputModule,
    MatButtonModule,
    MatSlideToggleModule,
    HasErrorDirective,
    HasErrorRootDirective,
  ],
  templateUrl: './system-settings.component.html',
  styleUrl: './system-settings.component.scss',
})
export class SystemSettingsComponent
  extends BaseEditComponent<SystemConfigDto>
  implements AfterViewInit
{
  private readonly systemConfigService = inject(SystemConfigService);

  override load() {
    this.dataLoaded.set(false);
    this.systemConfigService.get().subscribe({
      next: this.onEntityLoaded.bind(this),
      error: this.onFetchError.bind(this),
    });
  }

  override buildForm(): void {
    this.form = this.formBuilder.group({
      maintenanceMode: [false],
      announcement: ['', [Validators.maxLength(500)]],
    });
  }

  // Not calling super: it marks the page as loaded before the settings arrive.
  override ngAfterViewInit(): void {
    this.load();
  }

  save() {
    if (!this.form.valid || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);
    this.systemConfigService
      .update(this.form.getRawValue())
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: (response) => {
          this.onEntityLoaded(response);
          this.snackBar.open('Settings saved', 'Close', { duration: 2000 });
        },
        error: this.onFetchError.bind(this),
      });
  }

  private onEntityLoaded(response: SystemConfigDto): void {
    this.entity = response;
    this.form.patchValue(response);
    this.dataLoaded.set(true);
  }
}
