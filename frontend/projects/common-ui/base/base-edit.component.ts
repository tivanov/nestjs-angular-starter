import { Location } from '@angular/common';
import {
  AfterViewInit,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { delay, takeUntil } from 'rxjs';
import { BaseComponent } from './base.component';

@Component({
  selector: 'app-base-edit',
  template: '',
  standalone: true,
})
export abstract class BaseEditComponent<T>
  extends BaseComponent
  implements OnInit, AfterViewInit
{
  entity: T | null = null;

  form: FormGroup;

  /** True while a save request is pending; blocks a second submission. */
  readonly isSaving = signal(false);

  protected readonly route = inject(ActivatedRoute);

  protected readonly router = inject(Router);

  protected readonly formBuilder = inject(FormBuilder);

  protected readonly snackBar = inject(MatSnackBar);

  protected readonly location = inject(Location);

  protected readonly dialog = inject(MatDialog);

  /** The ID in the URL, or null on a create page. */
  get entityId(): string | null {
    return this.route.snapshot.paramMap.get('id');
  }

  ngOnInit() {
    this.buildForm();
  }

  ngAfterViewInit(): void {
    this.dataLoaded.set(false);

    this.route.paramMap
      .pipe(delay(0), takeUntil(this.ngUnsubscribe))
      .subscribe((params) => {
        if (params.get('id')) {
          this.load(params.get('id') ?? '');
        } else {
          this.dataLoaded.set(true);
        }
      });
  }

  reset() {
    if (this.entity) {
      this.form.patchValue(this.entity);
    } else {
      this.form.reset();
    }
  }

  exit() {
    this.location.back();
  }

  public onFetchError(error) {
    this.snackBar.open(this.extractErrorMessage(error), 'Dismiss', {
      duration: 5000,
    });
    console.error(error);
    this.dataLoaded.set(true);
  }

  public abstract load(id: string | null);

  public abstract buildForm(): void;
}
