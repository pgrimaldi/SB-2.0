import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, delay, of } from 'rxjs';
import { ComboboxItem } from '../../../entities/combobox/combobox-item';
import { isAuthorized, unauthorized } from '../auth/auth.mock';
import { DEMO_PROPERTY } from '../properties/properties.mock';

export const GROUPS: { propertyId: number; id: string; value: string }[] = [
  { propertyId: 1, id: '7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a71', value: 'Gruppo Mario Rossi' },
  { propertyId: 1, id: '7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a72', value: 'Hotel 5 Stelle' },
  { propertyId: 1, id: '7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a73', value: 'Famiglia Bianchi' },
  { propertyId: 1, id: '7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a74', value: 'Comitiva Scout Riccione' },
  { propertyId: 1, id: '7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a75', value: 'Famiglia Esposito' },
  { propertyId: 1, id: '7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a76', value: 'Gruppo Aziendale Delta' },
  { propertyId: 1, id: '7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a77', value: 'Famiglia Verdi' },
  { propertyId: 2, id: '7c2e4a10-5b3d-4e6f-9a1b-2c3d4e5f6a78', value: 'Famiglia Neri' },
];

/** `POST /api/booking/groups/group-combobox`: the groups of the property of the token, by name. */
export const groupComboboxMock = (
  request: HttpRequest<unknown>,
): Observable<HttpEvent<unknown>> => {
  if (!isAuthorized(request)) {
    return unauthorized(request);
  }
  const groups: ComboboxItem[] = GROUPS.filter((group) => group.propertyId === DEMO_PROPERTY.id)
    .map(({ id, value }) => ({ id, value }))
    .sort((first, second) => first.value.trim().localeCompare(second.value.trim(), 'it'));
  return of(new HttpResponse({ status: 200, url: request.url, body: groups })).pipe(delay(150));
};
