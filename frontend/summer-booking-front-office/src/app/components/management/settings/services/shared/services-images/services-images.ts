import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
} from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription, finalize } from 'rxjs';
import { ErrorTextBehaviour } from '../../../../../../behaviours/errors/error-text.behaviour';
import { isUploadable } from '../../../../../../behaviours/files/uploadable-file';
import { ValidationTextBehaviour } from '../../../../../../behaviours/validation/validation-text.behaviour';
import { ApiErrorCode } from '../../../../../../entities/errors/api-error-codes';
import { ApiProblem } from '../../../../../../entities/errors/api-problem';
import {
  IMAGE_UPLOAD_TYPES,
  MAX_IMAGE_UPLOAD_MEGABYTES,
  MEGABYTE,
} from '../../../../../../entities/shared/image-upload-types';
import { CatalogService } from '../../../../../../services/api/catalog/catalog.service';
import { toApiProblem } from '../../../../../../services/api/errors/to-api-problem';
import { IconButton } from '../../../../../shared/ui/buttons/icon-button/icon-button';
import { ConfirmPopup } from '../../../../../shared/ui/dialogs/confirm-popup/confirm-popup';
import { PageSpinner } from '../../../../../shared/ui/spinners/page-spinner/page-spinner';
import { SectionTitle } from '../../../../../shared/ui/titles/section-title/section-title';
import { FileDropZone } from '../../../../../shared/ui/uploads/file-drop-zone/file-drop-zone';
import { ServiceIcon, ServiceImage, ServiceImageOwner } from './service-image';

/** An icon of the grid: the value saved for the service and its image. */
export interface ServicesImagesIcon {
  value: ServiceIcon;
  url: string;
}

/**
 * The image of a service: one of the icons given, or an image from the computer, which is uploaded
 * after the service (`app-service-image-upload`). The saved image is deleted here, once confirmed.
 */
@Component({
  selector: 'app-services-images',
  imports: [ConfirmPopup, FileDropZone, IconButton, PageSpinner, SectionTitle, TranslatePipe],
  templateUrl: './services-images.html',
  styleUrl: './services-images.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServicesImages implements OnDestroy {
  /** The icons the service can have, in the order of the grid. */
  readonly icons = input<readonly ServicesImagesIcon[]>([]);
  readonly icon = input.required<FieldTree<ServiceIcon | null>>();
  readonly image = model.required<ServiceImage>();
  readonly owner = input(ServiceImageOwner.Service);
  /** The service the saved image is deleted from; null while adding one. */
  readonly idService = input<string | null>(null);
  /** Only to look at: icons and upload are off. */
  readonly isReadonly = input(false);
  /** The saved image could not be deleted, e.g. because the service is gone. */
  readonly failed = output<ApiProblem>();

  private readonly catalog = inject(CatalogService);
  private readonly errorText = inject(ErrorTextBehaviour);
  protected readonly validationText = inject(ValidationTextBehaviour);

  protected readonly imagesIcon = ['/assets/images/GeneralIcon_Images.svg'] as const;
  protected readonly addImageIcon = ['/assets/images/GeneralIcon_AddImage.svg'] as const;
  protected readonly removeIcon = ['/assets/images/GeneralIcon_Close.svg'] as const;
  protected readonly imageTypes = IMAGE_UPLOAD_TYPES.join(',');
  protected readonly maxImageMegabytes = MAX_IMAGE_UPLOAD_MEGABYTES;
  protected readonly chosenIcon = computed(() => this.icon()().value());
  private readonly file = computed(() => this.image().file);
  private readonly fileUrl = signal<string | null>(null);
  /** The image chosen, or else the saved one until an icon is chosen. */
  protected readonly previewUrl = computed(
    () => this.fileUrl() ?? (this.chosenIcon() === null ? this.image().savedUrl : null),
  );
  protected readonly isDeletionAsked = signal(false);
  protected readonly isDeleting = signal(false);
  private readonly choice = computed(() => [
    this.isReadonly(),
    this.chosenIcon(),
    this.previewUrl(),
  ]);
  /** The errors last until something else is chosen or the panel is locked. */
  protected readonly isImageTooLarge = linkedSignal({
    source: this.choice,
    computation: () => false,
  });
  /** The backend's answer for an image it would refuse for another reason, e.g. an empty file. */
  protected readonly invalidImageText = linkedSignal<unknown, string | null>({
    source: this.choice,
    computation: () => null,
  });
  private readonly deletionError = linkedSignal<unknown, ApiProblem | null>({
    source: this.choice,
    computation: () => null,
  });
  protected readonly deletionErrorText = this.errorText.message(this.deletionError);
  private deletion?: Subscription;

  constructor() {
    effect((onCleanup) => {
      const file = this.file();
      const url = file && URL.createObjectURL(file);
      this.fileUrl.set(url);
      onCleanup(() => {
        if (url) {
          URL.revokeObjectURL(url);
        }
      });
    });
  }

  protected chooseIcon(icon: ServiceIcon): void {
    this.icon()().value.set(icon);
    this.setFile(null);
  }

  protected chooseImage(files: readonly File[]): void {
    const [image] = files;
    if (!image) {
      return;
    }
    this.deletionError.set(null);
    this.isImageTooLarge.set(image.size > MAX_IMAGE_UPLOAD_MEGABYTES * MEGABYTE);
    const isInvalid =
      !this.isImageTooLarge() &&
      !isUploadable(image, IMAGE_UPLOAD_TYPES, MAX_IMAGE_UPLOAD_MEGABYTES);
    this.invalidImageText.set(
      isInvalid
        ? this.errorText.instant(ApiErrorCode.CatalogInvalidImage, {
            maxBytes: MAX_IMAGE_UPLOAD_MEGABYTES * MEGABYTE,
          })
        : null,
    );
    if (!this.isImageTooLarge() && !isInvalid) {
      this.icon()().value.set(null);
      this.setFile(image);
    }
  }

  /** The X: an image not saved yet just goes away, back to the icon read; the saved one is asked. */
  protected remove(): void {
    if (this.isReadonly()) {
      return;
    }
    if (!this.file()) {
      this.isDeletionAsked.set(true);
      return;
    }
    const { savedIcon } = this.image();
    const icon = this.icons().find(({ value }) => value === savedIcon)?.value ?? null;
    this.icon()().value.set(icon);
    this.setFile(null);
  }

  protected confirmDeletion(): void {
    this.isDeletionAsked.set(false);
    const idService = this.idService();
    if (this.isReadonly() || this.isDeleting() || !idService) {
      return;
    }
    this.isImageTooLarge.set(false);
    this.invalidImageText.set(null);
    this.deletionError.set(null);
    this.isDeleting.set(true);
    this.deletion = (
      this.owner() === ServiceImageOwner.AutomaticPrice
        ? this.catalog.deleteAutomaticPriceImage(idService)
        : this.catalog.deleteServiceImage(idService)
    )
      .pipe(finalize(() => this.isDeleting.set(false)))
      .subscribe({
        next: () => this.image.update((image) => ({ ...image, savedUrl: null })),
        error: (error: unknown) => {
          const problem = toApiProblem(error);
          this.deletionError.set(problem);
          this.failed.emit(problem);
        },
      });
  }

  private setFile(file: File | null): void {
    this.image.update((image) => ({ ...image, file }));
  }

  ngOnDestroy(): void {
    this.deletion?.unsubscribe();
  }
}
