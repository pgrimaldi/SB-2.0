import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Me } from '../../../entities/account/me';
import { ComboboxItem } from '../../../entities/combobox/combobox-item';
import { UpdateMeRequest } from '../../../entities/account/update-me-request';
import { Page, PageRequest } from '../../../entities/pagination/page';
import { CreateUserRequest } from '../../../entities/settings/user-management/create-user-request';
import { UpdateUserRequest } from '../../../entities/settings/user-management/update-user-request';
import { UserItem } from '../../../entities/settings/user-management/user-item';
import { UserSelectedItem } from '../../../entities/settings/user-management/user-selected-item';
import { onlyFieldsOf } from '../only-fields-of';
import { ifMatch, versionOf } from '../versions/version-headers';

@Injectable({ providedIn: 'root' })
export class IdentityService {
  private readonly httpClient = inject(HttpClient);
  private readonly endpoint = `${environment.apiBaseUrl}/identity`;
  private readonly usersEndpoint = `${this.endpoint}/property-users`;

  /** GET: the signed-in user, with its settings and permissions. */
  readonly me = (): Observable<Me> => this.httpClient.get<Me>(`${this.endpoint}/me`);

  /** The whole account but the password; answers the user as saved, with its new version. */
  readonly updateMe = (request: UpdateMeRequest, version: string | null): Observable<Me> =>
    this.httpClient.put<Me>(`${this.endpoint}/me`, onlyFieldsOf(UpdateMeRequest, request), {
      headers: ifMatch(version),
    });

  readonly usersList = (request: PageRequest): Observable<Page<UserItem>> =>
    this.httpClient.post<Page<UserItem>>(`${this.usersEndpoint}/users-list`, request);

  /** The users to choose from, as the backend decides them (e.g. those of the log filter). */
  readonly userCombobox = (): Observable<ComboboxItem[]> =>
    this.httpClient.post<ComboboxItem[]>(`${this.usersEndpoint}/user-combobox`, null);

  /** For the property of the token. Answers 201 with the new user. */
  readonly createUser = (request: CreateUserRequest): Observable<UserSelectedItem> =>
    this.httpClient.post<UserSelectedItem>(
      `${this.usersEndpoint}/create-user`,
      onlyFieldsOf(CreateUserRequest, request),
    );

  /** GET: the user travels in the query string (`?idUser=…`). Never the password. */
  readonly selectedUser = (idUser: string): Observable<UserSelectedItem> =>
    this.httpClient.get<UserSelectedItem>(`${this.usersEndpoint}/get-selected-user`, {
      params: { idUser },
    });

  /**
   * For the property of the token; `password` null keeps the saved one. Sends the version read and
   * answers the new version (the body, the user, is not read).
   */
  readonly updateUser = (
    request: UpdateUserRequest,
    version: string | null,
  ): Observable<string | null> =>
    this.httpClient
      .post<UserSelectedItem>(
        `${this.usersEndpoint}/update-user`,
        onlyFieldsOf(UpdateUserRequest, request),
        { headers: ifMatch(version), observe: 'response' },
      )
      .pipe(map(versionOf));

  /** For the property of the token. Answers 204 with no body. */
  readonly deleteUser = (idUser: string): Observable<void> =>
    this.httpClient.delete<void>(`${this.usersEndpoint}/${encodeURIComponent(idUser)}`);
}
