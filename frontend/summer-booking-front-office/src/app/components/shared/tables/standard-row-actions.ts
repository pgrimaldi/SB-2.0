import { Signal, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { TableRowAction } from '../ui/tables/table/table';
import { PermissionBehaviour } from '../../../behaviours/auth/permission.behaviour';
import { Permission } from '../../../entities/auth/permission';

/** Translation group `table.actions`. */
interface StandardRowActionLabels {
  delete: string;
  duplicate: string;
  edit: string;
}

/** A missing handler hides its button. */
export interface StandardRowActionHandlers<T> {
  delete?: (row: T) => void;
  duplicate?: (row: T) => void;
  edit?: (row: T) => void;
}

/** When a button is hidden or off on some rows; `disabledLabel` is its tooltip there. */
export interface StandardRowActionRule<T> {
  isHidden?: (row: T) => boolean;
  isDisabled?: (row: T) => boolean;
  disabledLabel?: Signal<string>;
}

export type StandardRowActionRules<T> = Partial<
  Record<keyof StandardRowActionHandlers<T>, StandardRowActionRule<T>>
>;

/** Always shown in this order. */
const STANDARD_ROW_ACTIONS = [
  { name: 'delete', icon: '/assets/images/GeneralIcon_Delete.svg' },
  { name: 'duplicate', icon: '/assets/images/Manager_Table_Duplicate.svg' },
  { name: 'edit', icon: '/assets/images/Manager_Table_Edit.svg' },
] as const;

/**
 * A page passes only the handlers of the buttons it wants. Part of the app, not of the component
 * library: it knows our translations and images (the table must use `pathIcon`). Without
 * `writePermission` delete and duplicate are off on every row; edit stays, to read the row.
 * Call it in an injection context, e.g. a field: `protected readonly rowActions = standardRowActions<Item>({ … });`.
 */
export function standardRowActions<T>(
  handlers: StandardRowActionHandlers<T>,
  rules: StandardRowActionRules<T> = {},
  writePermission?: Permission,
): Signal<readonly TableRowAction<T>[]> {
  const permissions = inject(PermissionBehaviour);
  const labels = toSignal(
    inject(TranslateService).stream('table.actions') as Observable<StandardRowActionLabels>,
    { initialValue: { delete: '', duplicate: '', edit: '' } },
  );
  return computed(() => {
    const isReadOnly = !permissions.can(writePermission);
    return STANDARD_ROW_ACTIONS.flatMap(({ name, icon }) => {
      const action = handlers[name];
      const rule = rules[name];
      const isOff = isReadOnly && name !== 'edit';
      return action
        ? [
            {
              label: labels()[name],
              icon,
              action,
              isHidden: rule?.isHidden,
              isDisabled: isOff ? () => true : rule?.isDisabled,
              disabledLabel: isOff ? undefined : rule?.disabledLabel?.(),
            },
          ]
        : [];
    });
  });
}
