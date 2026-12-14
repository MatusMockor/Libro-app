import {
  createApiClient,
  sessionBoundClients,
  type ApiClient,
  type AppClient,
  type Fetch,
  type TokenStore,
} from '../api';
import { AccountDeletion } from '../auth/account-deletion';
import { HttpAccountApi, HttpAuthApi } from '../auth/auth-api';
import type {
  AccountRemoval,
  EmailAuthentication,
  GoogleAuthentication,
  PasswordRecovery,
  SessionControl,
} from '../auth/auth-services';
import { systemClock, type Clock } from '../auth/clock';
import { CredentialsAuth } from '../auth/credentials-auth';
import { GoogleAuth } from '../auth/google/google-auth';
import type { GoogleIdTokenProvider } from '../auth/google/google-id-token-provider';
import { ObservableValue, type ReadableValue } from '../auth/observable-value';
import { PasswordReset } from '../auth/password-reset';
import { SessionManager } from '../auth/session-manager';
import { HttpLibraryShelves } from '../library/http-library-shelves';
import type { LibraryShelves } from '../library/library-shelves';
import { HttpMediaUploads } from '../media/http-media-uploads';
import type { LocalFiles } from '../media/local-files';
import type { PhotoPicker } from '../media/photo-picker';
import { HttpBookCandidates, type BookCandidates } from '../books/book-candidates';
import { createProfileServices } from '../profile/create-profile-services';
import type { ProfileServices } from '../profile/profile-services';
import { createReadingServices, type ReadingServices } from '../reading/reading-services';
import { createHomeServices, type HomeServices } from '../home/home-services';

export interface AppServices {
  readonly api: ApiClient;
  readonly session: SessionControl;
  readonly appUpdateRequired: ReadableValue<boolean>;
  readonly emailAuth: EmailAuthentication;
  readonly googleAuth: GoogleAuthentication;
  readonly passwordRecovery: PasswordRecovery;
  readonly accountRemoval: AccountRemoval;
  readonly profile: ProfileServices;
  readonly library: LibraryShelves;
  readonly reading: ReadingServices;
  readonly home: HomeServices;
  readonly bookCandidates: BookCandidates;
}

export interface AppServicesDependencies {
  readonly baseUrl: string;
  readonly appClient: AppClient | undefined;
  readonly tokenStore: TokenStore;
  readonly googleIdTokens: GoogleIdTokenProvider;
  readonly clock?: Clock;
  readonly fetch?: Fetch;
  readonly photoPicker: PhotoPicker;
  readonly localFiles: LocalFiles;
}

export function createAppServices(dependencies: AppServicesDependencies): AppServices {
  const appUpdateRequired = new ObservableValue(false);
  const clientOptions = {
    baseUrl: dependencies.baseUrl,
    appClient: dependencies.appClient,
    onAppUpdateRequired: () => {
      appUpdateRequired.set(true);
    },
    ...(dependencies.fetch === undefined ? {} : { fetch: dependencies.fetch }),
  };
  const authApi = new HttpAuthApi(createApiClient(clientOptions));
  const sessions = new SessionManager({
    store: dependencies.tokenStore,
    api: authApi,
    clock: dependencies.clock ?? systemClock,
  });
  const api = createApiClient({ ...clientOptions, credentials: sessions });
  const googleAuth = new GoogleAuth(authApi, dependencies.googleIdTokens, sessions);
  const sessionBoundApi = sessionBoundClients({ ...clientOptions, credentials: sessions });
  const mediaUploads = new HttpMediaUploads(api, dependencies.localFiles);

  return {
    api,
    session: sessions,
    appUpdateRequired,
    emailAuth: new CredentialsAuth(authApi, sessions),
    googleAuth,
    passwordRecovery: new PasswordReset(authApi, sessions),
    accountRemoval: new AccountDeletion(new HttpAccountApi(api), googleAuth, sessions),
    profile: createProfileServices(api, {
      picker: dependencies.photoPicker,
      localFiles: dependencies.localFiles,
      sessionBoundApi,
      sessions,
    }),
    library: new HttpLibraryShelves(sessionBoundApi, sessions),
    reading: createReadingServices({
      api,
      photoPicker: dependencies.photoPicker,
      photoUploads: mediaUploads,
      clock: dependencies.clock ?? systemClock,
    }),
    home: createHomeServices({
      api,
      photoPicker: dependencies.photoPicker,
      sessionBoundApi,
      localFiles: dependencies.localFiles,
      sessions,
    }),
    bookCandidates: new HttpBookCandidates(api),
  };
}
