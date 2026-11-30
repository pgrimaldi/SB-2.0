import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Permission } from '../../entities/auth/permission';
import { settingsPageGuard } from '../../views/settings/settings-pages';
import { AuthBehaviour } from './auth.behaviour';
import { PermissionBehaviour } from './permission.behaviour';

describe('PermissionBehaviour', () => {
  const ME = `${environment.apiBaseUrl}/identity/me`;

  const setup = () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const auth = TestBed.inject(AuthBehaviour);
    const permissions = TestBed.inject(PermissionBehaviour);
    const controller = TestBed.inject(HttpTestingController);
    const signIn = (id: string) => {
      auth.start(
        {
          accessToken: 'token',
          expiresIn: 900,
          user: { id, email: `${id}@e.it`, role: 'manager', propertyId: 'property-1' },
        },
        false,
      );
      TestBed.tick();
    };
    const answer = (permissionList: Permission[]) => {
      controller.expectOne(ME).flush({ permissions: permissionList });
      TestBed.tick();
    };
    const guard = (permission: Permission) =>
      firstValueFrom(
        TestBed.runInInjectionContext(() =>
          settingsPageGuard(permission)({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
        ) as Observable<boolean | UrlTree>,
      );
    return { permissions, controller, signIn, answer, guard };
  };

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('should read the permissions once per user, allowing everything until they are read', () => {
    const { permissions, controller, signIn, answer } = setup();

    signIn('user-1');
    expect(permissions.can(Permission.CatalogSettings)).toBe(true);
    answer([Permission.CatalogRead]);

    expect(permissions.can(Permission.CatalogRead)).toBe(true);
    expect(permissions.isDenied(Permission.CatalogSettings)()).toBe(true);
    expect(permissions.can(undefined)).toBe(true);
    TestBed.tick();
    controller.verify();

    signIn('user-2');
    expect(permissions.can(Permission.CatalogSettings)).toBe(true);
    answer([Permission.CatalogSettings]);
    expect(permissions.can(Permission.CatalogSettings)).toBe(true);
    expect(permissions.can(Permission.CatalogRead)).toBe(false);
  });

  it('should allow everything when the read fails: the backend still refuses', () => {
    const { permissions, controller, signIn } = setup();

    signIn('user-1');
    controller.expectOne(ME).flush(null, { status: 500, statusText: 'Server Error' });
    TestBed.tick();

    expect(permissions.can(Permission.StaffManage)).toBe(true);
  });

  it('should take a settings address the user cannot read to the first page they can', async () => {
    const { signIn, answer, guard } = setup();
    signIn('user-1');

    const refused = guard(Permission.StaffManage);
    answer([Permission.CatalogRead, Permission.AuditRead]);

    const url = (await refused) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(url)).toBe('/settings/bathhouse-configuration');
    expect(await guard(Permission.AuditRead)).toBe(true);
  });
});
