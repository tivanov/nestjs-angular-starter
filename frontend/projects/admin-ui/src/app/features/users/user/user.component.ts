import { UserRoleEnum, UserDto } from '@app/contracts';
import { Component, inject } from '@angular/core';
import {
  
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatOptionModule } from '@angular/material/core';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { UsersService } from '../../../../../../common-ui/services/users.service';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { LoginRecordsListComponent } from '../login-records-list/login-records-list.component';
import { HasErrorDirective } from '../../../../../../common-ui/directives/has-error.directive';
import { HasErrorRootDirective } from '../../../../../../common-ui/directives/has-error-root.directive';
import { BaseEditComponent } from '../../../../../../common-ui/base/base-edit.component';
import { finalize, Subscription } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { HttpEventType } from '@angular/common/http';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { EnvironmentService } from '../../../../../../common-ui/services/environment.service';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { CardComponent } from '../../../core/components/card/card.component';
import { LoadErrorComponent } from '../../../core/components/load-error/load-error.component';
import { SpinnerComponent } from '../../../core/components/spinner/spinner.component';

@Component({
  selector: 'app-user',
  imports: [
    MatFormFieldModule,
    ReactiveFormsModule,
    MatOptionModule,
    MatSelectModule,
    MatInputModule,
    MatButtonModule,
    MatSnackBarModule,
    LoginRecordsListComponent,
    HasErrorDirective,
    HasErrorRootDirective,
    MatIconModule,
    MatProgressBarModule,
    MatCheckboxModule,
    CardComponent,
    LoadErrorComponent,
    SpinnerComponent,
  ],
  templateUrl: './user.component.html',
  styleUrl: './user.component.scss',
})
export class UserComponent extends BaseEditComponent<UserDto> {
  changePasswordForm: FormGroup;

  roles = Object.values(UserRoleEnum);

  avatarUrl: string;

  avatarFile: File;

  uploadProgress: number;

  uploadSub: Subscription;

  private usersService = inject(UsersService);

  public env = inject(EnvironmentService);

  override ngOnInit(): void {
    super.ngOnInit();
    this.changePasswordForm = this.initPasswordForm();
  }

  load(id: string) {
    // Reloads of a shown user keep the page in place.
    if (!this.entity) {
      this.dataLoaded.set(false);
    }

    this.usersService.getById(id).subscribe({
      next: this.onUserLoaded.bind(this),
      error: this.onFetchError.bind(this),
    });
  }

  onUserLoaded(user: UserDto) {
    this.entity = user;
    this.dataLoaded.set(true);
    this.form.patchValue(user);
    this.form.get('password').clearValidators();
    this.form.get('password').disable();
    this.form.get('role').disable();
    this.form.get('userName').disable();

    if (this.entity.avatar) {
      if (!this.entity.avatar.startsWith('http')) {
        this.avatarUrl = `${this.env.apiUrl}${this.entity.avatar}`;
      } else {
        this.avatarUrl = this.entity.avatar;
      }
    } else {
      this.avatarUrl = 'assets/images/no-avatar.png';
    }

    if (user.lastLogin) {
      this.form.get('lastLogin').setValue(new Date(user.lastLogin));
    }
  }

  buildForm() {
    this.form = this.formBuilder.group({
      id: [{ value: '', disabled: true }],
      firstName: [, [Validators.maxLength(200)]],
      lastName: [, [Validators.maxLength(200)]],
      userName: [, [Validators.required, Validators.minLength(5)]],
      password: [, [Validators.minLength(6)]],
      email: [, [Validators.email]],
      phone: [, [Validators.maxLength(200)]],
      address: [, [Validators.maxLength(1000)]],
      role: [, Validators.required],
      lastLogin: [{ value: null, disabled: true }],
      country: [{ value: null, disabled: true }],
    });
  }

  initPasswordForm() {
    return this.formBuilder.group({
      password: [null, [Validators.required, Validators.minLength(6)]],
      logOutEverywhere: [false],
    });
  }

  changeRole(role: UserRoleEnum) {
    if (!this.entity || role === this.entity.role) {
      return;
    }

    this.usersService.updateRole(this.entity.id, { role }).subscribe({
      next: (user) => {
        this.snackBar.open('Role updated', 'Close', { duration: 2000 });
        this.onUserLoaded(user);
      },
      error: (error) => {
        // Put the select back on the stored role.
        this.entity = { ...this.entity };
        this.onFetchError(error);
      },
    });
  }

  toggleBlocked() {
    if (!this.entity) {
      return;
    }

    const blocked = !this.entity.isBlocked;
    this.usersService.setBlocked(this.entity.id, blocked).subscribe({
      next: (user) => {
        this.snackBar.open(blocked ? 'User blocked' : 'User unblocked', 'Close', {
          duration: 2000,
        });
        this.onUserLoaded(user);
      },
      error: this.onFetchError.bind(this),
    });
  }

  changePassword() {
    if (!this.entity || !this.changePasswordForm.valid || this.isSaving()) {
      return;
    }

    if (!confirm('Are you sure you want to change password?')) {
      return;
    }

    const command = this.changePasswordForm.getRawValue();
    this.isSaving.set(true);
    this.usersService
      .changePassword(this.entity.id, command)
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: (user) => {
          this.snackBar.open('Password changed', 'Close', { duration: 2000 });
          this.onUserLoaded(user);
        },
        error: this.onFetchError.bind(this),
      });
  }

  save() {
    if (!this.form.valid || this.isSaving()) {
      return;
    }

    const val = this.form.getRawValue();

    if (val.id) {
      this.isSaving.set(true);
      this.usersService
        .updateBasicData(val.id, val)
        .pipe(finalize(() => this.isSaving.set(false)))
        .subscribe({
          next: () => {
            this.snackBar.open('User updated', 'Close', { duration: 2000 });
            this.exit();
          },
          error: this.onFetchError.bind(this),
        });
    } else {
      if (!val.password) {
        this.snackBar.open('Password is required', '', { duration: 2000 });
        return;
      }

      // Stays set after success, so the same user cannot be created twice.
      this.isSaving.set(true);
      this.usersService.create(val).subscribe({
        next: () => {
          this.snackBar.open('User created', 'Close', { duration: 2000 });
          void this.router.navigate(['/users/list']);
        },
        error: (error) => {
          this.isSaving.set(false);
          this.onFetchError(error);
        },
      });
    }
  }

  override reset() {
    if (this.entity) {
      this.onUserLoaded(this.entity);
    } else {
      this.form.reset();
    }
  }

  onFileSelected(event) {
    this.avatarFile = event.target.files[0];
  }

  uploadAvatar() {
    if (!this.avatarFile || !this.entity) {
      return;
    }

    this.uploadSub = this.usersService
      .uploadAvatar(this.entity?.id, this.avatarFile)
      .pipe(
        finalize(() => {
          this.snackBar.open('Avatar uploaded', 'Close', { duration: 2000 });
          this.load(this.entity.id);
        })
      )
      .subscribe({
        next: (event) => {
          if (event.type == HttpEventType.UploadProgress) {
            this.uploadProgress = Math.round(
              100 * (event.loaded / event.total)
            );
          }
        },
        error: this.onFetchError.bind(this),
      });
  }

  cancelUpload() {
    this.uploadSub.unsubscribe();
    this.uploadProgress = null;
    this.uploadSub = null;
  }
}
