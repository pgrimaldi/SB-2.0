import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormField,
  MAX_LENGTH,
  TreeValidationResult,
  disabled,
  form,
  metadata,
  readonly,
  submit,
} from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { EMPTY, Observable, firstValueFrom } from 'rxjs';
import { AuthBehaviour } from '../../../../../behaviours/auth/auth.behaviour';
import { PermissionBehaviour } from '../../../../../behaviours/auth/permission.behaviour';
import { ErrorTextBehaviour } from '../../../../../behaviours/errors/error-text.behaviour';
import { DropdownList } from '../../../../../behaviours/forms/dropdown-list';
import {
  UnsavedChanges,
  UnsavedChangesBehaviour,
} from '../../../../../behaviours/forms/unsaved-changes.behaviour';
import {
  apiFieldError,
  apiFieldErrorsOrGeneral,
  clearApiFieldErrors,
} from '../../../../../behaviours/validation/api-field-errors';
import { ValidationTextBehaviour } from '../../../../../behaviours/validation/validation-text.behaviour';
import { Permission } from '../../../../../entities/auth/permission';
import {
  MAX_SUMMARY_TEMPLATE_BODY_LENGTH,
  MAX_SUMMARY_TEMPLATE_SUBJECT_LENGTH,
  MAX_SUMMARY_TEMPLATE_TITLE_LENGTH,
  SUMMARY_TEMPLATE_PLACEHOLDERS,
  SummaryTemplate,
} from '../../../../../entities/bookings/summary-template';
import { ApiErrorCode } from '../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../entities/errors/api-problem';
import { toApiProblem } from '../../../../../services/api/errors/to-api-problem';
import { NotificationService } from '../../../../../services/api/notification/notification.service';
import { comparableJson } from '../../../../shared/forms/text-comparison';
import { requiredText } from '../../../../shared/forms/validators';
import { RowOrStack } from '../../../../shared/layout/row-or-stack/row-or-stack';
import { Button, ButtonAppearance, ButtonSize } from '../../../../shared/ui/buttons/button/button';
import { IconButton } from '../../../../shared/ui/buttons/icon-button/icon-button';
import { Checkbox } from '../../../../shared/ui/checkboxes/checkbox/checkbox';
import { AlertPopup } from '../../../../shared/ui/dialogs/alert-popup/alert-popup';
import { CenteredMessagePopup } from '../../../../shared/ui/dialogs/centered-message-popup/centered-message-popup';
import { FilledTextField } from '../../../../shared/ui/inputs/filled-text-field/filled-text-field';
import { FilledTextarea } from '../../../../shared/ui/inputs/filled-textarea/filled-textarea';
import { PageSpinner } from '../../../../shared/ui/spinners/page-spinner/page-spinner';
import { Spinner } from '../../../../shared/ui/spinners/spinner/spinner';
import { DeleteItemsPopup } from '../../../delete-items-popup/delete-items-popup';
import { VersionConflictPopup } from '../../../version-conflict-popup/version-conflict-popup';

/**
 * "Imposta modelli" of the popup "Invia riepilogo prenotazione": the templates of the property and
 * one form, for a new template or for the one of the pencil.
 */
@Component({
  selector: 'app-reservation-summary-templates',
  imports: [
    AlertPopup,
    Button,
    CenteredMessagePopup,
    Checkbox,
    DeleteItemsPopup,
    FilledTextField,
    FilledTextarea,
    FormField,
    IconButton,
    PageSpinner,
    RowOrStack,
    Spinner,
    TranslatePipe,
    VersionConflictPopup,
  ],
  templateUrl: './reservation-summary-templates.html',
  styleUrl: './reservation-summary-templates.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReservationSummaryTemplates implements UnsavedChanges, OnDestroy {
  /** [X of the popups]. */
  readonly pathIcon = input<readonly string[] | null>();
  readonly back = output<void>();

  private readonly auth = inject(AuthBehaviour);
  private readonly notifications = inject(NotificationService);
  private readonly errorText = inject(ErrorTextBehaviour);
  private readonly unsaved = inject(UnsavedChangesBehaviour);
  private readonly validationText = inject(ValidationTextBehaviour);

  protected readonly ButtonAppearance = ButtonAppearance;
  protected readonly ButtonSize = ButtonSize;
  protected readonly key = 'management.bookings.reservation_detail.summary_templates';
  protected readonly backIcon = ['/assets/images/GeneralIcon_ArrowLeft.svg'] as const;
  protected readonly editIcon = ['/assets/images/Manager_Table_Edit.svg'] as const;
  protected readonly cancelEditIcon = ['/assets/images/ReservationDetail_CancelEdit.svg'] as const;
  protected readonly deleteIcon = ['/assets/images/GeneralIcon_Delete.svg'] as const;
  protected readonly placeholders = Object.entries(SUMMARY_TEMPLATE_PLACEHOLDERS).map(
    ([name, word]) => ({ name, word }),
  );
  protected readonly isReadOnly = inject(PermissionBehaviour).isDenied(Permission.CatalogSettings);

  protected readonly templates: DropdownList<SummaryTemplate> = new DropdownList(
    () => (this.auth.user()?.propertyId ? this.notifications.summaryTemplates() : EMPTY),
    this.errorText,
    () =>
      this.idDefault.set(
        this.templates.items().find(({ isDefault }) => isDefault)?.idTemplate ?? null,
      ),
  );
  protected readonly idDefault = signal<string | null>(null);
  protected readonly isSettingDefault = signal(false);
  protected readonly isDefaultErrorShown = signal(false);
  private readonly defaultError = signal<ApiProblem | null>(null);
  protected readonly defaultErrorMessage = this.errorText.message(this.defaultError);

  protected readonly templateToDelete = signal<SummaryTemplate | null>(null);
  protected readonly idTemplatesToDelete = computed(() => {
    const idTemplate = this.templateToDelete()?.idTemplate;
    return idTemplate ? [idTemplate] : [];
  });
  protected readonly isDeleteAsked = signal(false);

  readonly isSaving = signal(false);
  protected readonly isSaved = signal(false);
  protected readonly isConflictShown = signal(false);
  private readonly saveError = signal<ApiProblem | null>(null);
  protected readonly saveErrorMessage = this.errorText.message(this.saveError);
  /** The template of the pencil as it was read, an empty one for a new template. */
  protected readonly original = signal(new SummaryTemplate());
  private readonly draft = signal(new SummaryTemplate());
  protected readonly templateForm = form(this.draft, (path) => {
    requiredText(path.title);
    requiredText(path.subject);
    requiredText(path.body);
    metadata(path.title, MAX_LENGTH, () => MAX_SUMMARY_TEMPLATE_TITLE_LENGTH);
    metadata(path.subject, MAX_LENGTH, () => MAX_SUMMARY_TEMPLATE_SUBJECT_LENGTH);
    metadata(path.body, MAX_LENGTH, () => MAX_SUMMARY_TEMPLATE_BODY_LENGTH);
    disabled(path, () => this.isReadOnly());
    readonly(path, () => this.isSaving());
  });
  protected readonly titleError = this.validationText.message(this.templateForm.title);
  protected readonly subjectError = this.validationText.message(this.templateForm.subject);
  protected readonly bodyError = this.validationText.message(this.templateForm.body);
  private readonly isChanged = computed(
    () => comparableJson(this.draft()) !== comparableJson(this.original()),
  );
  protected readonly canCancel = computed(() => this.isChanged() || !!this.original().idTemplate);
  protected readonly canSave = computed(
    () => !this.isReadOnly() && this.isChanged() && this.templateForm().valid(),
  );
  private readonly fields = viewChild.required<ElementRef<HTMLElement>>('fields');

  constructor() {
    this.unsaved.watch(this);
    this.templates.load();
  }

  hasUnsavedChanges(): boolean {
    return this.isChanged();
  }

  protected async goBack(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.back.emit();
    }
  }

  protected async edit(template: SummaryTemplate): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.show(template);
      this.fields().nativeElement.scrollIntoView({ block: 'nearest' });
    }
  }

  protected async cancel(): Promise<void> {
    if (await this.unsaved.confirmDiscard(this)) {
      this.show();
    }
  }

  /** Saved at once in place of the one before; the form is emptied when it has another template. */
  protected async setDefault(template: SummaryTemplate, isDefault: boolean): Promise<void> {
    if (this.isSettingDefault()) {
      return;
    }
    const idPrevious = this.idDefault();
    const idTemplate = isDefault ? template.idTemplate : null;
    const idEdited = this.original().idTemplate;
    const isOtherEdited = !!idEdited && idEdited !== template.idTemplate;
    this.idDefault.set(idTemplate);
    if (isOtherEdited && !(await this.unsaved.confirmDiscard(this))) {
      this.idDefault.set(idPrevious);
      return;
    }
    this.isSettingDefault.set(true);
    this.notifications.setDefaultSummaryTemplate(idTemplate).subscribe({
      next: () => {
        this.isSettingDefault.set(false);
        if (isOtherEdited) {
          this.show();
        }
      },
      error: (error: unknown) => {
        const problem = toApiProblem(error);
        this.isSettingDefault.set(false);
        this.idDefault.set(idPrevious);
        this.defaultError.set(problem);
        this.isDefaultErrorShown.set(true);
        if (problem.code === ApiErrorCode.NotificationTemplateNotFound) {
          this.templates.load();
        }
      },
    });
  }

  protected askDelete(template: SummaryTemplate): void {
    this.templateToDelete.set(template);
    this.isDeleteAsked.set(true);
  }

  protected readonly deleteTemplate = ([idTemplate]: string[]): Observable<void> =>
    this.notifications.deleteSummaryTemplate(idTemplate);

  /** The template is gone, by this delete or by somebody else's. */
  protected afterDelete(): void {
    const { idTemplate } = this.original();
    if (idTemplate && idTemplate === this.templateToDelete()?.idTemplate) {
      this.show();
    }
    this.templates.load();
  }

  protected afterDeleteError({ code }: ApiProblem): void {
    if (code === ApiErrorCode.NotificationTemplateNotFound) {
      this.afterDelete();
    }
  }

  protected save(): void {
    if (this.isSaving() || !this.auth.user()?.propertyId || !this.canSave()) {
      return;
    }
    void submit(this.templateForm, async (): Promise<TreeValidationResult> => {
      const { idTemplate, version } = this.original();
      this.isSaving.set(true);
      this.saveError.set(null);
      try {
        await firstValueFrom(
          idTemplate
            ? this.notifications.updateSummaryTemplate(idTemplate, this.draft(), version)
            : this.notifications.addSummaryTemplate(this.draft()),
        );
        this.show();
        this.templates.load();
        this.isSaved.set(true);
        return undefined;
      } catch (error: unknown) {
        const problem = toApiProblem(error);
        if (problem.code === ApiErrorCode.ResourceVersionConflict) {
          this.isConflictShown.set(true);
          this.show();
          this.templates.load();
          return undefined;
        }
        if (problem.code === ApiErrorCode.NotificationTemplateTitleTaken) {
          return apiFieldError(this.templateForm.title, problem.code);
        }
        if (problem.code === ApiErrorCode.NotificationTemplateNotFound) {
          this.templates.load();
        }
        return apiFieldErrorsOrGeneral(problem, this.templateForm, (general) =>
          this.saveError.set(general),
        );
      } finally {
        this.isSaving.set(false);
      }
    });
  }

  private show(template = new SummaryTemplate()): void {
    clearApiFieldErrors(this.templateForm);
    this.original.set(template);
    this.draft.set(template);
    this.templateForm().reset();
    this.saveError.set(null);
  }

  ngOnDestroy(): void {
    this.unsaved.unwatch(this);
    this.templates.destroy();
  }
}
