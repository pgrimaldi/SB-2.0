import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { ErrorTextBehaviour } from '../../../../../../behaviours/errors/error-text.behaviour';
import { ApiProblem } from '../../../../../../entities/errors/api-problem';
import { CatalogService } from '../../../../../../services/api/catalog/catalog.service';
import { toApiProblem } from '../../../../../../services/api/errors/to-api-problem';
import { TableErrorPopup } from '../../../../../shared/ui/dialogs/table-error-popup/table-error-popup';
import { ServiceImage, ServiceImageOwner } from '../services-images/service-image';

/**
 * Uploads the image chosen in `app-services-images` once its service is saved. The service stays
 * saved also when the image is refused: a popup says why.
 */
@Component({
  selector: 'app-service-image-upload',
  imports: [TableErrorPopup, TranslatePipe],
  templateUrl: './service-image-upload.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServiceImageUpload {
  readonly owner = input(ServiceImageOwner.Service);
  /** [X]. */
  readonly pathIcon = input<readonly string[] | null>();

  private readonly catalog = inject(CatalogService);
  private readonly errorText = inject(ErrorTextBehaviour);

  protected readonly problem = signal<ApiProblem | null>(null);
  protected readonly reason = this.errorText.message(this.problem);

  /** Never fails; without an image chosen there is nothing to do. */
  async upload(idService: string, { file }: ServiceImage): Promise<void> {
    if (!file) {
      return;
    }
    try {
      await firstValueFrom(
        this.owner() === ServiceImageOwner.AutomaticPrice
          ? this.catalog.uploadAutomaticPriceImage(idService, file)
          : this.catalog.uploadServiceImage(idService, file),
      );
    } catch (error: unknown) {
      this.problem.set(toApiProblem(error));
    }
  }

  protected closed(isOpen: boolean): void {
    if (!isOpen) {
      this.problem.set(null);
    }
  }
}
