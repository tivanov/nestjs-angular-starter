import {
  Component,
  effect,
  inject,
  input,
  model,
  OnInit,
  untracked,
} from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { IdNameDto } from '@app/contracts';
import { takeUntil } from 'rxjs';
import { BaseComponent } from './base.component';

@Component({
  selector: 'app-base-picker',
  template: '',
  standalone: true,
})
export abstract class BasePickerComponent<T extends IdNameDto>
  extends BaseComponent
  implements OnInit
{
  readonly label = input<string | null>(null);

  readonly selectIfOnlyOne = input<boolean | null>(null);

  readonly disabled = input<boolean>();

  readonly required = input<boolean | null>(null);

  readonly placeholder = input<string | null>(null);

  readonly control = input<FormControl | null>(null);

  readonly controlName = input<string | null>(null);

  readonly formGroup = input<FormGroup | null>(null);

  readonly multiple = input<boolean | null>(null);

  readonly hint = input<string | null>(null);

  readonly value = model<string | null>();

  /** The control in use: from the form group, the `control` input, or its own. */
  activeControl: FormControl | null = null;

  options: T[] | null = [];

  protected readonly snackBar = inject(MatSnackBar);

  constructor() {
    super();

    // Both run after ngOnInit, so the control exists. Unbound inputs are left alone.
    effect(() => {
      const disabled = this.disabled();
      if (disabled !== undefined) {
        untracked(() =>
          disabled ? this.activeControl?.disable() : this.activeControl?.enable()
        );
      }
    });

    effect(() => {
      const value = this.value();
      if (value !== undefined) {
        untracked(() => {
          if (this.activeControl && this.activeControl.value !== value) {
            this.activeControl.setValue(value);
          }
        });
      }
    });
  }

  protected initControl() {
    let control: FormControl | null = this.control();
    const controlName = this.controlName();
    const formGroup = this.formGroup();
    if (controlName && formGroup) {
      control = formGroup.controls[controlName] as FormControl;
      if (!control) {
        throw new Error(
          `Control with name ${controlName} not found in form group `
        );
      }
    }

    this.activeControl = control ?? new FormControl('', []);
    if (this.activeControl) {
      this.activeControl.valueChanges
        .pipe(takeUntil(this.ngUnsubscribe))
        .subscribe((value) => {
          this.value.set(value);
        });
    }
  }

  protected onFetchError(error: any) {
    this.snackBar.open(this.extractErrorMessage(error), 'Dismiss', {
      duration: 5000,
    });
    console.error(error);
    setTimeout(() => {
      this.dataLoaded.set(true);
    });
  }

  ngOnInit() {
    this.dataLoaded.set(false);
    this.initControl();
    this.load();
  }

  protected onOptionsLoaded(options: T[]) {
    this.options = options;
    if (this.selectIfOnlyOne() && this.options.length === 1) {
      this.activeControl?.setValue(this.options[0].id);
    } else if (this.activeControl?.value) {
      if (typeof this.activeControl.value === 'string') {
        if (!this.options.find((c) => c.id === this.activeControl?.value)) {
          this.activeControl.setValue(null);
        }
      } else if (Array.isArray(this.activeControl.value)) {
        if (!this.options.find((c) => this.activeControl?.value.includes(c.id))) {
          this.activeControl.setValue(null);
        }
      }
    }

    setTimeout(() => {
      this.dataLoaded.set(true);
    });
  }

  public getSelected(): T | null {
    if (!this.options || !this.activeControl?.value) {
      return null;
    }

    return this.options.find((o) => o.id === this.activeControl?.value) ?? null;
  }

  public hasError(error) {
    return (
      this.activeControl &&
      this.activeControl.hasError(error) &&
      (this.activeControl.dirty || this.activeControl.touched)
    );
  }

  public controlHasError(control, error) {
    return control?.hasError(error) && (control.dirty || control.touched);
  }

  public isInvalid() {
    return (
      this.activeControl &&
      this.activeControl.invalid &&
      (this.activeControl.dirty || this.activeControl.touched)
    );
  }

  protected abstract load(): void;
}
