import { Route } from '@angular/router';
import { UserRoleEnum } from '@app/contracts';
import { MigrationsListComponent } from './migrations-list/migrations-list.component';

export const routes: Route[] = [
  {
    path: '',
    data: {
      roles: [UserRoleEnum.Admin],
      title: 'Migrations',
    },
    component: MigrationsListComponent,
  },
];
