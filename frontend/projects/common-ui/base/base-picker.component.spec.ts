import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { IdNameDto } from '@app/contracts';
import { BasePickerComponent } from './base-picker.component';

const options: IdNameDto[] = [{ id: 'only', name: 'Only' }];

@Component({
  selector: 'app-test-picker',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestPickerComponent extends BasePickerComponent<IdNameDto> {
  protected load() {
    this.onOptionsLoaded(options);
  }
}

describe('BasePickerComponent inputs', () => {
  function render(inputs: Record<string, unknown>) {
    TestBed.configureTestingModule({
      providers: [{ provide: MatSnackBar, useValue: { open: vi.fn() } }],
    });
    const fixture = TestBed.createComponent(TestPickerComponent);
    Object.entries(inputs).forEach(([name, value]) =>
      fixture.componentRef.setInput(name, value)
    );
    const changes: (string | null | undefined)[] = [];
    fixture.componentInstance.value.subscribe((value) => changes.push(value));
    fixture.detectChanges();
    return { fixture, picker: fixture.componentInstance, changes };
  }

  it('writes a bound value to the control and follows later changes', () => {
    const { fixture, picker } = render({ value: 'only' });
    expect(picker.activeControl?.value).toBe('only');

    fixture.componentRef.setInput('value', null);
    fixture.detectChanges();
    expect(picker.activeControl?.value).toBeNull();
  });

  it('reports the only option once when asked to select it', () => {
    const { picker, changes } = render({ selectIfOnlyOne: true });
    expect(picker.activeControl?.value).toBe('only');
    expect(changes).toEqual(['only']);
  });

  it('clears a value that is not among the options', () => {
    const control = new FormControl('gone');
    const { changes } = render({ control });
    expect(control.value).toBeNull();
    expect(changes).toEqual([null]);
  });

  it('disables a control it created and enables it again', () => {
    const { fixture, picker } = render({ disabled: true });
    expect(picker.activeControl?.disabled).toBe(true);

    fixture.componentRef.setInput('disabled', false);
    fixture.detectChanges();
    expect(picker.activeControl?.enabled).toBe(true);
  });

  it('leaves a disabled control alone when disabled is not bound', () => {
    const control = new FormControl({ value: 'only', disabled: true });
    render({ control });
    expect(control.disabled).toBe(true);
  });
});
