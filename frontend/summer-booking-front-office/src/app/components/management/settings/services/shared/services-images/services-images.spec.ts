import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { Observable, of, throwError } from 'rxjs';
import { BarServiceIcon } from '../../../../../../entities/enums/bar-service-icon';
import { ApiErrorCode } from '../../../../../../entities/errors/api-error-codes';
import { CatalogService } from '../../../../../../services/api/catalog/catalog.service';
import { ServiceIcon, ServiceImageOwner, noServiceImage } from './service-image';
import { ServicesImages } from './services-images';

const IMAGE = new File(['image'], 'pizza.png', { type: 'image/png' });
const SAVED_URL = 'https://files.example.test/pizza.webp';

describe('ServicesImages', () => {
  const setup = async ({
    savedUrl = null as string | null,
    savedIcon = null as ServiceIcon | null,
    owner = ServiceImageOwner.Service,
    deletion = (): Observable<void> => of(undefined),
  } = {}) => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:image');
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue();
    const deleteServiceImage = vi.fn(deletion);
    const deleteAutomaticPriceImage = vi.fn(deletion);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: CatalogService, useValue: { deleteServiceImage, deleteAutomaticPriceImage } },
      ],
    });
    TestBed.inject(TranslateService).use('it');
    const service = signal<{ icon: ServiceIcon | null }>({ icon: savedIcon });
    const fixture = TestBed.createComponent(ServicesImages);
    const images = fixture.componentInstance;
    const setInputs = (inputs: Record<string, unknown>) => {
      Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
      return fixture.whenStable();
    };
    await setInputs({
      icons: Object.values(BarServiceIcon).map((value) => ({ value, url: '' })),
      icon: TestBed.runInInjectionContext(() => form(service)).icon,
      image: { ...noServiceImage(), savedUrl, savedIcon },
      idService: 'b5',
      owner,
    });
    return {
      fixture,
      images,
      setInputs,
      deleteServiceImage,
      deleteAutomaticPriceImage,
      icon: () => service().icon,
    };
  };

  afterEach(() =>
    document.querySelectorAll('.cdk-overlay-container').forEach((overlay) => overlay.remove()),
  );

  it('should have either an icon or an image, the saved one until something is chosen', async () => {
    const { fixture, images, icon } = await setup({ savedUrl: SAVED_URL });

    expect(images['previewUrl']()).toBe(SAVED_URL);
    images['chooseIcon'](BarServiceIcon.Coffee);
    await fixture.whenStable();
    expect(icon()).toBe(BarServiceIcon.Coffee);
    expect(images['previewUrl']()).toBeNull();
    images['chooseImage']([IMAGE]);
    await fixture.whenStable();
    expect(icon()).toBeNull();
    expect(images.image().file).toBe(IMAGE);
    expect(images['previewUrl']()).toBe('blob:image');
  });

  it('should take away an image not saved yet without asking, back to the icon read', async () => {
    const { fixture, images, icon, deleteServiceImage } = await setup({
      savedIcon: BarServiceIcon.Coffee,
    });

    images['chooseImage']([IMAGE]);
    images['remove']();
    await fixture.whenStable();
    expect(images['previewUrl']()).toBeNull();
    expect(icon()).toBe(BarServiceIcon.Coffee);
    expect(images['isDeletionAsked']()).toBe(false);
    expect(deleteServiceImage).not.toHaveBeenCalled();
  });

  it('should delete the saved image only once confirmed, never while it is only to look at', async () => {
    const { images, setInputs, deleteServiceImage } = await setup({ savedUrl: SAVED_URL });

    await setInputs({ isReadonly: true });
    images['remove']();
    expect(images['isDeletionAsked']()).toBe(false);
    await setInputs({ isReadonly: false });
    images['remove']();
    expect(images['isDeletionAsked']()).toBe(true);
    expect(deleteServiceImage).not.toHaveBeenCalled();
    images['confirmDeletion']();
    expect(deleteServiceImage).toHaveBeenCalledExactlyOnceWith('b5');
    expect(images['previewUrl']()).toBeNull();
  });

  it('should delete the image of an automatic price with its own API', async () => {
    const { images, deleteServiceImage, deleteAutomaticPriceImage } = await setup({
      savedUrl: SAVED_URL,
      owner: ServiceImageOwner.AutomaticPrice,
    });

    images['remove']();
    images['confirmDeletion']();
    expect(deleteAutomaticPriceImage).toHaveBeenCalledExactlyOnceWith('b5');
    expect(deleteServiceImage).not.toHaveBeenCalled();
  });

  it('should keep the image and say why when it cannot be deleted', async () => {
    const { fixture, images } = await setup({
      savedUrl: SAVED_URL,
      deletion: () =>
        throwError(
          () =>
            new HttpErrorResponse({
              status: 404,
              error: { status: 404, code: ApiErrorCode.ServiceNotFound },
            }),
        ),
    });
    const failures: string[] = [];
    images.failed.subscribe(({ code }) => failures.push(code));

    images['remove']();
    images['confirmDeletion']();
    await fixture.whenStable();
    expect(images['previewUrl']()).toBe(SAVED_URL);
    expect(images['deletionErrorText']()).toBe('error.unknown');
    expect(images['isDeleting']()).toBe(false);
    expect(failures).toEqual([ApiErrorCode.ServiceNotFound]);
  });
});
