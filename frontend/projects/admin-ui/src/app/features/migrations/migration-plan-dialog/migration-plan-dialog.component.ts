import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MigrationDirectionEnum, MigrationPlanDto } from '@app/contracts';

export interface IMigrationPlanDialogData {
  plan: MigrationPlanDto;
}

/** Lists the steps about to run. Closes with `true` when confirmed. */
@Component({
  selector: 'app-migration-plan-dialog',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
  ],
  templateUrl: './migration-plan-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MigrationPlanDialogComponent {
  protected readonly plan =
    inject<IMigrationPlanDialogData>(MAT_DIALOG_DATA).plan;

  protected readonly Direction = MigrationDirectionEnum;

  protected readonly hasReverts = this.plan.steps.some(
    (step) => step.direction === MigrationDirectionEnum.Down,
  );
}
