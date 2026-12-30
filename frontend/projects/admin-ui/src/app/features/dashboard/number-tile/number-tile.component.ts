import { Component, input, OnInit } from '@angular/core';

import { BaseComponent } from '../../../../../../common-ui/base/base.component';
import { ShortNumberPipe } from '../../../../../../common-ui/pipes/short-number.pipe';

@Component({
    selector: 'app-number-tile',
    imports: [ShortNumberPipe],
    templateUrl: './number-tile.component.html',
    styleUrl: './number-tile.component.scss'
})
export class NumberTileComponent extends BaseComponent implements OnInit {
  readonly text = input<string>();

  readonly value = input<number>();

  constructor() {
    super();
  }

  async ngOnInit() {}
}
