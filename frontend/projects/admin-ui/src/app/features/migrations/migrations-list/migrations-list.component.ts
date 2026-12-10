import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  MIGRATIONS_INITIAL_TARGET,
  MigrationDto,
  MigrationRunResultDto,
  MigrationStatusEnum,
} from '@app/contracts';
import { BaseComponent } from '../../../../../../common-ui/base/base.component';
import { MigrationsService } from '../../../../../../common-ui/services/migrations.service';
import { CardComponent } from '../../../core/components/card/card.component';
import { SpinnerComponent } from '../../../core/components/spinner/spinner.component';
import { MigrationPlanDialogComponent } from '../migration-plan-dialog/migration-plan-dialog.component';

const DEFAULT_COLUMNS = [
  'status',
  'name',
  'description',
  'appliedAt',
  'lastDurationMs',
  'flags',
  'lastError',
  'actions',
];

const MOBILE_COLUMNS = ['status', 'name', 'actions'];

/** Not a `BaseListComponent`: the list is small and unpaged. */
@Component({
  selector: 'app-migrations-list',
  imports: [
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatTooltipModule,
    CardComponent,
    SpinnerComponent,
  ],
  templateUrl: './migrations-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MigrationsListComponent extends BaseComponent implements OnInit {
  private readonly migrationsService = inject(MigrationsService);

  private readonly dialog = inject(MatDialog);

  private readonly snackbar = inject(MatSnackBar);

  protected readonly Status = MigrationStatusEnum;

  protected readonly initialTarget = MIGRATIONS_INITIAL_TARGET;

  protected readonly migrations = signal<MigrationDto[]>([]);

  protected readonly loading = signal(false);

  /** True while a plan is being fetched or executed. */
  protected readonly running = signal(false);

  protected readonly lastResult = signal<MigrationRunResultDto | null>(null);

  protected readonly displayedColumns = computed(() =>
    this.isMobile() ? MOBILE_COLUMNS : DEFAULT_COLUMNS,
  );

  /** The newest applied migration. The list is ordered by name. */
  protected readonly currentName = computed(
    () =>
      this.migrations()
        .filter((m) => m.status === MigrationStatusEnum.Applied)
        .at(-1)?.name,
  );

  protected readonly hasPending = computed(() =>
    this.migrations().some(
      (m) =>
        m.status === MigrationStatusEnum.Pending ||
        m.status === MigrationStatusEnum.Failed,
    ),
  );

  protected readonly canRevertAll = computed(
    () => !!this.currentName() && !this.isRevertBlocked(),
  );

  protected readonly failedStep = computed(() =>
    this.lastResult()?.steps.find((step) => !step.success),
  );

  ngOnInit() {
    this.load();
  }

  protected load() {
    this.loading.set(true);
    this.migrationsService.getAll().subscribe({
      next: (migrations) => {
        this.migrations.set(migrations);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.showError(error);
      },
    });
  }

  /**
   * True when moving to `target` would have to revert an irreversible or
   * missing migration. The backend enforces this too.
   */
  protected isRevertBlocked(target = MIGRATIONS_INITIAL_TARGET): boolean {
    return this.migrations().some(
      (m) =>
        m.name > target &&
        ((m.status === MigrationStatusEnum.Applied && !m.reversible) ||
          (m.status === MigrationStatusEnum.Missing && !!m.appliedAt)),
    );
  }

  /** `null` applies everything; `'0'` reverts everything. */
  protected migrateTo(target: string | null) {
    this.running.set(true);
    this.lastResult.set(null);
    this.migrationsService.getPlan(target).subscribe({
      next: (plan) => {
        // The modal dialog blocks the page while the user decides.
        this.running.set(false);

        if (!plan.steps.length) {
          this.showMessage('Already at target');
          return;
        }

        this.dialog
          .open(MigrationPlanDialogComponent, {
            data: { plan },
            width: '640px',
          })
          .afterClosed()
          .subscribe((confirmed) => {
            if (confirmed) {
              this.run(target);
            }
          });
      },
      error: (error) => {
        this.running.set(false);
        this.showError(error);
      },
    });
  }

  protected firstLine(value?: string): string {
    return value?.split('\n')[0] ?? '';
  }

  private run(target: string | null) {
    this.running.set(true);
    this.migrationsService.migrate({ target }).subscribe({
      next: (result) => {
        this.running.set(false);
        this.lastResult.set(result);
        if (result.success) {
          this.showMessage(`Ran ${result.steps.length} migration step(s)`);
        }

        this.load();
      },
      error: (error) => {
        this.running.set(false);
        this.showError(error);
        this.load();
      },
    });
  }

  private showError(error: unknown) {
    this.showMessage(this.extractErrorMessage(error));
  }

  private showMessage(message: string) {
    this.snackbar.open(message, 'Dismiss', { duration: 5000 });
  }
}
