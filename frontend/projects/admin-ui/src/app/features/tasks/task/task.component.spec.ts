import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { TaskDto, TaskTypeEnum } from '@app/contracts';
import { of } from 'rxjs';
import { type Mocked, vi } from 'vitest';
import { TasksService } from '../../../../../../common-ui/services/tasks.service';
import { TaskComponent } from './task.component';

describe('TaskComponent request payloads', () => {
  let component: TaskComponent;
  let tasks: Mocked<Pick<TasksService, 'getOne' | 'create' | 'update'>>;

  beforeEach(() => {
    tasks = { getOne: vi.fn(), create: vi.fn(), update: vi.fn() };
    tasks.create.mockReturnValue(of({} as TaskDto));
    tasks.update.mockReturnValue(of({} as TaskDto));
    TestBed.configureTestingModule({
      providers: [provideRouter([]),
        { provide: TasksService, useValue: tasks },
        { provide: MatSnackBar, useValue: { open: vi.fn() } }],
    });
    component = TestBed.runInInjectionContext(() => new TaskComponent());
    component.ngOnInit();
    vi.spyOn(component['router'], 'navigate').mockResolvedValue(true);
    component.form.patchValue({ type: TaskTypeEnum.RunScript, name: 'Example' });
  });

  afterEach(() => component.ngOnDestroy());

  it('creates without an ID after a form reset', () => {
    component.reset();
    component.form.patchValue({ type: TaskTypeEnum.RunScript, name: 'Example' });
    component.onSubmit();
    expect(tasks.create).toHaveBeenCalled();
    expect('id' in tasks.create.mock.lastCall![0]).toBe(false);
    expect(tasks.update).not.toHaveBeenCalled();
  });

  it('loads and resets an entity and updates using its ID in the URL', () => {
    const task = { id: 'task-id', name: 'Original', type: TaskTypeEnum.RunScript } as TaskDto;
    tasks.getOne.mockReturnValue(of(task));
    component.load(task.id);
    expect(component.entity).toEqual(task);
    expect(component.dataLoaded()).toBe(true);
    component.form.patchValue({ name: 'Changed' });
    component.reset();
    expect(component.form.value.name).toBe('Original');
    component.onSubmit();
    const [id, command] = tasks.update.mock.lastCall!;
    expect(id).toBe(task.id);
    expect('id' in command).toBe(false);
    expect('type' in command).toBe(false);
    expect(tasks.create).not.toHaveBeenCalled();
  });

  it('does not submit an invalid form', () => {
    component.form.patchValue({ name: null });
    component.onSubmit();
    expect(tasks.create).not.toHaveBeenCalled();
    expect(tasks.update).not.toHaveBeenCalled();
  });
});
