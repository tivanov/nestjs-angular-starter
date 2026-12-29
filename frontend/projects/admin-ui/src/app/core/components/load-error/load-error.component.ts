import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { BaseComponent } from '../../../../../../common-ui/base/base.component';

@Component({
  selector: 'app-load-error',
  imports: [MatButtonModule],
  templateUrl: './load-error.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadErrorComponent extends BaseComponent {
  readonly message = input.required<string>();

  readonly retry = output<void>();
}
