import { ContentChild, Directive } from '@angular/core';
import { NgControl } from '@angular/forms';
import { ReplaySubject } from 'rxjs';

/**
 * Finds the form control inside a `mat-form-field`. `NgControl` is the common
 * base of `FormControlName` (`formControlName="x"`), `FormControlDirective`
 * (`[formControl]="x"`) and `NgModel`, so all binding styles work.
 */
@Directive({
  selector: 'mat-form-field',
  standalone: true,
})
export class HasErrorRootDirective {
  @ContentChild(NgControl)
  set formControl(formControl: NgControl) {
    this._formControl$.next(formControl);
  }

  get formControl$() {
    return this._formControl$.asObservable();
  }

  private _formControl$ = new ReplaySubject<NgControl>(1);
}
