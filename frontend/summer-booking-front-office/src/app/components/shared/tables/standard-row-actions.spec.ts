import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { PermissionBehaviour } from '../../../behaviours/auth/permission.behaviour';
import { Permission } from '../../../entities/auth/permission';
import { standardRowActions } from './standard-row-actions';

interface Item {
  name: string;
}

describe('standardRowActions', () => {
  const setup = () => {
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        {
          provide: PermissionBehaviour,
          useValue: { can: (permission?: Permission) => permission !== Permission.CatalogSettings },
        },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('it', {
      table: { actions: { delete: 'Elimina', duplicate: 'Duplica', edit: 'Modifica' } },
    });
    translate.setTranslation('en', {
      table: { actions: { delete: 'Delete', duplicate: 'Duplicate', edit: 'Edit' } },
    });
    translate.use('it');
    return translate;
  };

  it('should give only the buttons with a function, each calling it with the row', () => {
    setup();
    const edited: string[] = [];
    const actions = TestBed.runInInjectionContext(() =>
      standardRowActions<Item>({ edit: (item) => edited.push(item.name) }),
    );

    expect(actions().map(({ label }) => label)).toEqual(['Modifica']);
    actions()[0].action({ name: 'Ombrellone' });
    expect(edited).toEqual(['Ombrellone']);
  });

  it('should pass on when a button is hidden or off on a row, with the tooltip of the off button', () => {
    setup();
    const actions = TestBed.runInInjectionContext(() =>
      standardRowActions<Item>(
        { delete: () => undefined, edit: () => undefined },
        {
          delete: { isHidden: ({ name }) => name === 'Titolare' },
          edit: {
            isDisabled: ({ name }) => name === 'Titolare',
            disabledLabel: signal('Non modificabile'),
          },
        },
      ),
    );

    const [deleteAction, editAction] = actions();
    expect(deleteAction.isHidden?.({ name: 'Titolare' })).toBe(true);
    expect(deleteAction.isHidden?.({ name: 'Bagnino' })).toBe(false);
    expect(editAction.isDisabled?.({ name: 'Titolare' })).toBe(true);
    expect(editAction.disabledLabel).toBe('Non modificabile');
  });

  it('should turn off delete and duplicate without the permission to write, keeping edit to read', () => {
    setup();
    const actions = TestBed.runInInjectionContext(() =>
      standardRowActions<Item>(
        { delete: () => undefined, duplicate: () => undefined, edit: () => undefined },
        { delete: { isDisabled: () => false, disabledLabel: signal('Non eliminabile') } },
        Permission.CatalogSettings,
      ),
    );

    const [deleteAction, duplicateAction, editAction] = actions();
    expect(deleteAction.isDisabled?.({ name: 'Ombrellone' })).toBe(true);
    expect(deleteAction.disabledLabel).toBeUndefined();
    expect(duplicateAction.isDisabled?.({ name: 'Ombrellone' })).toBe(true);
    expect(editAction.isDisabled).toBeUndefined();
  });
});
