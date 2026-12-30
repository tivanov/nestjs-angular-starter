import { Component, input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { MenuLinkItemComponent } from '../menu-link-item/menu-link-item.component';
import {  MatDividerModule } from '@angular/material/divider';
import { MenuItem, MenuItemTypeEnum } from '../side-menu.service';

@Component({
    imports: [
        CommonModule,
        FontAwesomeModule,
        MenuLinkItemComponent,
        MatDividerModule,
    ],
    selector: 'app-menu-dropdown-item',
    templateUrl: 'menu-dropdown-item.component.html',
    styleUrls: ['menu-dropdown-item.component.scss']
})
export class MenuDropdownItemComponent implements OnInit {
  readonly item = input.required<MenuItem>();

  readonly level = input(0);

  MenuItemTypeEnum = MenuItemTypeEnum;

  public expanded = false;

  ngOnInit() {}
}
