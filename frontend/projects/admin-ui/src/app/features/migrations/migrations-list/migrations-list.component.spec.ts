import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FaIconLibrary } from '@fortawesome/angular-fontawesome';
import { faSpinner } from '@fortawesome/free-solid-svg-icons';

import { MigrationsListComponent } from './migrations-list.component';

describe('MigrationsListComponent', () => {
  let component: MigrationsListComponent;
  let fixture: ComponentFixture<MigrationsListComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MigrationsListComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    // The app registers icons in AppComponent; the spinner needs this one.
    TestBed.inject(FaIconLibrary).addIcons(faSpinner);

    fixture = TestBed.createComponent(MigrationsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
