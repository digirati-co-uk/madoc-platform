import { AnnotationPageInput, CompleteAnnotationPageRequest } from '../types/schemas/annotations';
import { AnnotationPageRecord, JsonObject } from '../iiif/types';
import type { AnalyticsQuery, AnalyticsReport } from '../types/analytics';
import type { RecordPageViewRequest } from '../types/schemas/analytics';
import invariant from 'tiny-invariant';
import {
  ActivityOptions,
  ActivityOrderedCollection,
  ActivityOrderedCollectionPage,
  ChangeDiscoveryActivityRequest,
} from '../activity-streams/change-discovery-types';
import { UpdateResourceDetailsRequest } from '../database/queries/update-resource-details';
import { CrowdsourcingApi } from '../extensions/capture-models/crowdsourcing-api';
import { ConfigInjectionExtension } from '../extensions/capture-models/ConfigInjection/ConfigInjection.extension';
import type { ConfigInjectionSettings } from '../extensions/capture-models/ConfigInjection/types';
import type { CaptureModelExtension } from '../extensions/capture-models/extension';
import { DynamicDataSourcesExtension } from '../extensions/capture-models/DynamicDataSources/DynamicDataSources.extension';
import { Paragraphs } from '../extensions/capture-models/Paragraphs/Paragraphs.extension';
import { plainTextSource } from '../extensions/capture-models/DynamicDataSources/sources/Plaintext.source';
import { ExtensionManager } from '../extensions/extension-manager';
import { NotificationExtension } from '../extensions/notifications/extension';
import { getDefaultPageBlockDefinitions } from '../extensions/page-blocks/default-definitions';
import type { ProjectExportCreateInput } from '../extensions/project-export/standard-plan';
import { PageBlockExtension } from '../extensions/page-blocks/extension';
import { MediaExtension } from '../extensions/media/extension';
import { ProjectExportExtension } from '../extensions/project-export/extension';
import { ProjectTemplateExtension } from '../extensions/projects/extension';
import { SiteManagerExtension } from '../extensions/site-manager/extension';
import { SystemExtension } from '../extensions/system/extension';
import { TaskExtension } from '../extensions/tasks/extension';
import { ThemeExtension } from '../extensions/themes/extension';
import type { CompletionItem } from '../frontend/shared/capture-models/editor/input-types/AutocompleteField/AutocompleteField';
import type { CaptureModel } from '../frontend/shared/capture-models/types/capture-model';
import type { BaseField } from '../frontend/shared/capture-models/types/field-types';
import type { RevisionRequest } from '../frontend/shared/capture-models/types/revision-request';
import type { FacetConfig } from '../frontend/shared/features/MetadataFacetEditor';
import type { GetLocalisationResponse, ListLocalisationsResponse } from '../routes/admin/localisation';
import { UpdateManifestDetailsRequest } from '../routes/iiif/manifests/update-manifest-details';
import type { AnnotationStyles } from '../types/annotation-styles';
import {
  CanvasDeletionSummary,
  ManifestDeletionSummary,
  ProjectDeletionSummary,
  CollectionDeletionSummary,
} from '../types/deletion-summary';
import { PublicUserProfile, Site, SiteUser, UserInformationRequest } from '../extensions/site-manager/types';
import { ProjectManifestTasks } from '../types/manifest-tasks';
import { NoteListResponse } from '../types/personal-notes';
import { TrainingVideoWatchedRequest, TrainingVideoWatchedResponse } from '../types/schemas/training-video';
import { Pm2StatusResponse } from '../types/pm2';
import type { IIIFBackfillTask } from './tasks/backfill-all-iiif-properties';
import { CreateProjectUpdate, ProjectFeedback, ProjectMember, ProjectUpdate } from '../types/projects';
import { BullMqCancelSearchIndexResult, BullMqResumeQueueResult, BullMqSnapshot } from '../types/bullmq-status';
import { ResourceLinkResponse } from '../types/schemas/linking';
import { configurationLayers } from '../utility/configuration-layers';
import type { SettingsConfigurationSnapshot, SettingsConfigurationUpdate } from '../types/settings-configuration';
import { ProjectConfiguration } from '../types/schemas/project-configuration';
import { SearchIngestRequest, SearchResponse, SearchQuery } from '../types/search';
import { SiteTerms } from '../types/site-terms';
import { SearchIndexable } from '../utility/capture-model-to-indexables';
import { NotFound } from '../utility/errors/not-found';
import { parseUrn } from '../utility/parse-urn';
import { WebhookExtension } from '../webhooks/webhook-extension';
import { ApiRequest } from './api-definitions/_meta';
import { fetchJson } from './fetch-json';
import { BaseTask } from './tasks/base-task';
import { Manifest } from '@iiif/presentation-3';
import { CanvasNormalized, CollectionNormalized } from '@iiif/presentation-3-normalized';
import { CreateCollection } from '../types/schemas/create-collection';
import { CollectionListResponse } from '../types/schemas/collection-list';
import { CollectionFull } from '../types/schemas/collection-full';
import { CreateManifest } from '../types/schemas/create-manifest';
import { ItemStructureList, ItemStructureListItem, UpdateStructureList } from '../types/schemas/item-structure-list';
import { CreateCanvas } from '../types/schemas/create-canvas';
import { ManifestListResponse } from '../types/schemas/manifest-list';
import { CrowdsourcingManifestTask } from './tasks/crowdsourcing-manifest-task';
import { ExportResourceTask } from './tasks/export-resource-task';
import { ImportManifestTask } from './tasks/import-manifest';
import { ImportCollectionTask } from './tasks/import-collection';
import { ManifestFull } from '../types/schemas/manifest-full';
import { GetMetadata } from '../types/schemas/get-metadata';
import { MetadataUpdate } from '../types/schemas/metadata-update';
import { CanvasFull } from '../types/canvas-full';
import { stringify } from 'query-string';
import { CreateProject } from '../types/schemas/create-project';
import { ProjectSnippet } from '../types/schemas/project-snippet';
import { ApiError } from '../utility/errors/api-error';
import { Pagination } from '../types/schemas/_pagination';
import { CrowdsourcingTask } from './tasks/crowdsourcing-task';
import { ResourceClaim } from '../routes/projects/create-resource-claim';
import { ProjectList } from '../types/schemas/project-list';
import { Project, ProjectFull } from '../types/project-full';
import { UserDetails } from '../types/schemas/user-details';
import { CrowdsourcingReviewMerge } from './tasks/crowdsourcing-review';
import { CrowdsourcingCanvasTask } from './tasks/crowdsourcing-canvas-task';
import { ConfigResponse } from '../types/schemas/config-response';
import { ResourceLinkRow } from '../database/queries/linking-queries';
import { SearchIndexTask } from './tasks/search-index-task';
import { JsonProjectTemplate, ProjectTemplate } from '../extensions/projects/types';
import { ApiKey } from '../types/api-key';
import { TabularProjectTemplateConfig } from '../types/tabular-project-template-config';
import type { TabularProjectMetadataUpdate } from '../types/schemas/tabular-project-metadata';
import {
  ProjectSearchIndexConfiguration,
  ProjectSearchIndexDefinition,
  ProjectSearchIndexRequest,
  PublicProjectSearchIndex,
} from '../types/schemas/project-search-index';

export type ApiClientWithoutExtensions = Omit<
  ApiClient,
  | 'crowdsourcing'
  | 'pageBlocks'
  | 'media'
  | 'tasks'
  | 'system'
  | 'themes'
  | 'siteManager'
  | 'projectTemplates'
  | 'getCaptureModelDataSources'
  | 'cloneCaptureModel'
>;

type ApiDebugRequestInfo = {
  method?: string;
  path?: string;
  route?: string | null;
  status?: number;
  totalMs?: number;
};

type ApiDebugMiddlewareInfo = {
  name: string;
  totalMs: number;
  selfMs: number;
  downstreamMs: number;
};

type ApiDebugStepInfo = {
  step: string;
  durationMs: number;
};

export type ApiDebugPayload = {
  request?: ApiDebugRequestInfo;
  middleware?: ApiDebugMiddlewareInfo[];
  steps?: ApiDebugStepInfo[];
  totalMs?: number;
};

export type ApiDebugRequestLog = {
  id: number;
  method: string;
  endpoint: string;
  endpointWithDebug: string;
  status: number;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  pagePath?: string;
  debug?: ApiDebugPayload;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getSearchQueryEndpoint() {
  return '/api/madoc/search';
}

function getMadocSearchBasePath() {
  return '/api/madoc/search';
}

function getTypesenseProxyBasePath(siteSlug?: string) {
  if (siteSlug) {
    return `/s/${siteSlug}/madoc/api/typesense`;
  }
  return '/api/madoc/typesense';
}

export class ApiClient {
  private readonly gateway: string;
  private readonly isServer: boolean;
  private readonly user?: { userId?: number; siteId?: number };
  private readonly fetcher: typeof fetchJson;
  private readonly publicSiteSlug?: string;
  private errorHandlers: Array<() => void> = [];
  private jwt?: string;
  private readonly jwtFunction?: () => string;
  private errorRecoveryHandlers: Array<() => void> = [];
  private debugRequestHandlers: Array<(request: ApiDebugRequestLog) => void> = [];
  private debugRequests: ApiDebugRequestLog[] = [];
  private debugRequestCounter = 0;
  private runtimeDebugEnabled = false;
  private isDown = false;
  private currentUser?: { scope: string[]; user: { id: string; name?: string } };
  // Public.
  pageBlocks!: PageBlockExtension;
  media!: MediaExtension;
  tasks!: TaskExtension;
  system!: SystemExtension;
  themes!: ThemeExtension;
  notifications!: NotificationExtension;
  siteManager!: SiteManagerExtension;
  projectTemplates!: ProjectTemplateExtension;
  projectExport!: ProjectExportExtension;
  crowdsourcing!: CrowdsourcingApi;
  webhooks!: WebhookExtension;

  constructor(options: {
    gateway: string;
    publicSiteSlug?: string;
    jwt?: string | (() => string);
    asUser?: { userId?: number; siteId?: number; userName?: string };
    customerFetcher?: typeof fetchJson;
    customCaptureModelExtensions?: (api: ApiClient) => Array<CaptureModelExtension>;
    withoutExtensions?: boolean;
  }) {
    this.gateway = options.gateway;
    this.jwtFunction = typeof options.jwt === 'string' ? undefined : options.jwt;
    this.jwt = typeof options.jwt === 'string' ? options.jwt : undefined;
    this.user = options.asUser;
    this.isServer = !(globalThis as any).window;
    this.fetcher = options.customerFetcher || fetchJson;
    this.publicSiteSlug = options.publicSiteSlug;
    const captureModelDataSources = [plainTextSource];

    // This extension will be fine.
    this.notifications = new NotificationExtension(this);
    this.tasks = new TaskExtension(this);

    if (options.withoutExtensions) {
      this.crowdsourcing = new CrowdsourcingApi(this, null, captureModelDataSources);
      return;
    }

    this.webhooks = new WebhookExtension(this);
    this.pageBlocks = new PageBlockExtension(this, getDefaultPageBlockDefinitions());
    this.media = new MediaExtension(this);
    this.system = new SystemExtension(this);
    this.themes = new ThemeExtension(this);
    this.siteManager = new SiteManagerExtension(this);
    this.projectTemplates = new ProjectTemplateExtension(this);
    this.projectExport = new ProjectExportExtension(this);
    const captureModelExtensions = new ExtensionManager(
      options.customCaptureModelExtensions
        ? options.customCaptureModelExtensions(this)
        : [
            // Allows for OCR to be detected and added to models
            new Paragraphs(this),
            // Allows for dynamic values to be applied to models
            new DynamicDataSourcesExtension(this, captureModelDataSources),
            // Allows for configuration to make last-minute changes to models.
            new ConfigInjectionExtension(this),
          ]
    );
    this.crowdsourcing = new CrowdsourcingApi(this, captureModelExtensions, captureModelDataSources);
  }

  dispose() {
    this.pageBlocks?.dispose();
    this.media?.dispose();
    this.tasks.dispose();
    this.system?.dispose();
    this.themes?.dispose();
    this.notifications.dispose();
    this.siteManager?.dispose();
    this.projectTemplates?.dispose();
    this.projectExport?.dispose();
    this.webhooks?.dispose();
    this.crowdsourcing.dispose();
    this.errorHandlers = [];
    this.errorRecoveryHandlers = [];
    this.debugRequestHandlers = [];
    this.debugRequests = [];
  }

  private getJwt() {
    if (!this.jwt && this.jwtFunction) {
      this.jwt = this.jwtFunction();
    }

    return this.jwt;
  }

  invalidateJwt() {
    if (this.jwtFunction) {
      this.jwt = this.jwtFunction();
    }
  }

  resolveUrl(pathName: string) {
    if (pathName.startsWith('/')) {
      return `${this.gateway}${pathName}`;
    }
    return `${this.gateway}/${pathName}`;
  }

  getCurrentUser() {
    if (this.isServer) {
      throw new Error('Can only be called from the browser.');
    }

    const jwt = this.getJwt();

    if (!this.isAuthorised() || !jwt) {
      return;
    }

    if (!this.currentUser) {
      const [, base64Payload] = jwt.split('.');

      if (!base64Payload) {
        return;
      }

      const payload = atob(base64Payload);
      const token = JSON.parse(payload);

      this.currentUser = {
        scope: token.scope.split(' '),
        user: {
          id: token.sub,
          name: token.name,
        },
      };
    }
    return this.currentUser;
  }

  getIsServer() {
    return this.isServer;
  }

  isAuthorised() {
    if (this.isServer) {
      return !!this.user;
    }

    return !!this.getJwt();
  }

  onError(func: () => void) {
    if (this.errorHandlers.indexOf(func) === -1) {
      this.errorHandlers.push(func);
    }
    return () => {
      this.errorHandlers = this.errorHandlers.filter(e => e !== func);
    };
  }

  onErrorRecovery(func: () => void) {
    if (this.errorRecoveryHandlers.indexOf(func) === -1) {
      this.errorRecoveryHandlers.push(func);
    }
    return () => {
      this.errorRecoveryHandlers = this.errorRecoveryHandlers.filter(e => e !== func);
    };
  }

  onDebugRequest(func: (request: ApiDebugRequestLog) => void) {
    if (this.debugRequestHandlers.indexOf(func) === -1) {
      this.debugRequestHandlers.push(func);
    }
    return () => {
      this.debugRequestHandlers = this.debugRequestHandlers.filter(handler => handler !== func);
    };
  }

  getDebugRequests() {
    return [...this.debugRequests];
  }

  clearDebugRequests() {
    this.debugRequests = [];
  }

  setRuntimeDebugEnabled(enabled: boolean) {
    this.runtimeDebugEnabled = enabled;

    if (!enabled) {
      this.clearDebugRequests();
    }
  }

  private isRequestDebugEnabled() {
    return process.env.NODE_ENV === 'development' || this.runtimeDebugEnabled;
  }

  private appendDebugQuery(endpoint: string) {
    if (!this.isRequestDebugEnabled()) {
      return endpoint;
    }

    const [endpointWithoutHash, hash = ''] = endpoint.split('#');
    const [pathName, queryString = ''] = endpointWithoutHash.split('?');
    const params = new URLSearchParams(queryString);
    if (!params.has('debug')) {
      params.set('debug', 'true');
    }
    const encodedQueryString = params.toString();

    return `${pathName}${encodedQueryString ? `?${encodedQueryString}` : ''}${hash ? `#${hash}` : ''}`;
  }

  private getPagePath() {
    if (this.isServer) {
      return undefined;
    }
    return `${window.location.pathname}${window.location.search}`;
  }

  private getResponseDebug(data: unknown): ApiDebugPayload | undefined {
    if (!isObject(data) || !isObject(data.debug)) {
      return undefined;
    }

    const debug = data.debug as Record<string, unknown>;
    const mappedDebug: ApiDebugPayload = {};

    if (isObject(debug.request)) {
      const request = debug.request;
      mappedDebug.request = {
        method: typeof request.method === 'string' ? request.method : undefined,
        path: typeof request.path === 'string' ? request.path : undefined,
        route: typeof request.route === 'string' ? request.route : request.route === null ? null : undefined,
        status: typeof request.status === 'number' ? request.status : undefined,
        totalMs: typeof request.totalMs === 'number' ? request.totalMs : undefined,
      };
    }

    if (Array.isArray(debug.middleware)) {
      mappedDebug.middleware = debug.middleware
        .filter(item => isObject(item))
        .map(item => ({
          name: typeof item.name === 'string' ? item.name : 'unknown',
          totalMs: typeof item.totalMs === 'number' ? item.totalMs : 0,
          selfMs: typeof item.selfMs === 'number' ? item.selfMs : 0,
          downstreamMs: typeof item.downstreamMs === 'number' ? item.downstreamMs : 0,
        }));
    }

    if (Array.isArray(debug.steps)) {
      mappedDebug.steps = debug.steps
        .filter(item => isObject(item))
        .map(item => ({
          step: typeof item.step === 'string' ? item.step : 'unknown',
          durationMs: typeof item.durationMs === 'number' ? item.durationMs : 0,
        }));
    }

    if (typeof debug.totalMs === 'number') {
      mappedDebug.totalMs = debug.totalMs;
    }

    return mappedDebug;
  }

  private recordDebugRequest(request: ApiDebugRequestLog) {
    if (!this.isRequestDebugEnabled()) {
      return;
    }

    this.debugRequests.push(request);
    if (this.debugRequests.length > 200) {
      this.debugRequests.shift();
    }
    for (const handler of this.debugRequestHandlers) {
      handler(request);
    }
  }

  async wrapTask<After, Task extends BaseTask = BaseTask>(
    target: Promise<Task>,
    after: (task: Task) => After | Promise<After>,
    {
      interval = 1000,
      progress,
      percent,
      setRootStatistics,
      root,
    }: {
      interval?: number;
      percent?: (p: number) => void;
      setRootStatistics?: (stats: BaseTask['root_statistics']) => void;
      progress?: (remaining: number) => void;
      root?: boolean;
    } = {}
  ): Promise<After> {
    const task = await target;
    const taskId = task?.id;

    if (!taskId) {
      throw new Error('Invalid task');
    }

    return new Promise((resolve, reject) => {
      let intervalId = 0;
      let loading = false;

      const tryReturn = () => {
        if (loading) {
          return;
        }
        loading = true;
        this.getTask(taskId, { all: true, root_statistics: root })
          .then(latestTask => {
            loading = false;
            if (latestTask.status === 3) {
              clearInterval(intervalId);
              resolve(after(latestTask as any));
              return;
            }
            if (latestTask.status === -1) {
              clearInterval(intervalId);
              reject(latestTask);
            }

            if (setRootStatistics) {
              if (latestTask.root_statistics) {
                setRootStatistics(latestTask.root_statistics);
              }
            }

            if (percent) {
              if (latestTask.root_statistics) {
                const remaining = latestTask.root_statistics.done + latestTask.root_statistics.error;
                const total =
                  remaining +
                  latestTask.root_statistics.progress +
                  latestTask.root_statistics.accepted +
                  latestTask.root_statistics.not_started;

                if (total > 0) {
                  percent(remaining / total);
                }
              } else if (latestTask.subtasks) {
                const remaining = latestTask.subtasks.filter(t => t.status === 3 || t.status === -1).length || 0;
                const total = latestTask.subtasks.length;

                percent(remaining / total);
              }
            }

            if (progress) {
              const remaining = latestTask.subtasks?.filter(t => t.status !== 3).length || 0;

              progress(remaining);
            }
          })
          .catch(error => {
            clearInterval(intervalId);
            reject(error);
          });
      };

      intervalId = setInterval(tryReturn, interval) as any;
    });
  }

  async request<Return, Body = any>(
    endpoint: string,
    {
      method = 'GET',
      body,
      jwt = this.getJwt(),
      publicRequest = false,
      xml = false,
      plaintext = false,
      returnText = false,
      headers = {},
      raw = false,
      formData = false,
      allow404 = false,
    }: {
      method?: 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';
      body?: Body;
      jwt?: string;
      publicRequest?: boolean;
      xml?: boolean;
      plaintext?: boolean;
      returnText?: boolean;
      headers?: any;
      raw?: boolean;
      formData?: boolean;
      allow404?: boolean;
    } = {}
  ): Promise<Return> {
    const startedAt = Date.now();
    const pagePath = this.getPagePath();
    const endpointWithDebug = this.appendDebugQuery(endpoint);

    if (!publicRequest && !jwt) {
      console.log(`Not authorised to ${method} ${endpointWithDebug}`);

      throw new ApiError('Not authorised');
    }

    const response = await this.fetcher<Return>(this.gateway, endpointWithDebug, {
      method,
      body,
      jwt: jwt,
      asUser: this.user,
      xml,
      plaintext,
      returnText,
      headers,
      raw,
      formData,
    });
    const endedAt = Date.now();

    this.recordDebugRequest({
      id: this.debugRequestCounter++,
      method,
      endpoint,
      endpointWithDebug,
      status: response.status,
      startedAt,
      endedAt,
      durationMs: endedAt - startedAt,
      pagePath,
      debug: this.getResponseDebug(response.data),
    });

    if (response.error) {
      if (response.status === 404) {
        if (allow404) {
          return null as any;
        }
        throw new NotFound(`${method} ${endpoint} not found`);
      }

      if (response.status === 502 && !this.isServer) {
        this.isDown = true;
        for (const err of this.errorHandlers) {
          err();
        }
        await new Promise(resolve => setTimeout(resolve, 3000));
        // Browser clients can wait for recovery; server requests must release their resources.
        return this.request(endpoint, { method, body, jwt });
      }

      if (response.status === 401 && !this.isServer) {
        const match = window.location.pathname.match(/s\/([^/]+)\//);
        if (match) {
          const [, slug] = match;
          const refreshEndpoint = this.appendDebugQuery(`/s/${slug}/auth/refresh`);
          const newTokenResponse = await fetchJson<{ token: string }>(this.gateway, refreshEndpoint, {
            method: 'POST',
            body: {
              token: jwt,
            },
            asUser: this.user,
          });

          if (newTokenResponse.error || !(newTokenResponse as any)?.data?.token) {
            window.location.href = `/s/${slug}/login?redirect=${encodeURI(
              window.location.pathname + window.location.search
            )}`;

            console.log(response.debugResponse);
            throw new ApiError('Unknown error', response.debugResponse);
          }

          this.jwt = (newTokenResponse.data as any).token as any;
          // Still wait.
          await new Promise(resolve => setTimeout(resolve, 1000));

          return this.request(endpoint, { method, body, jwt: this.jwt });
        }
      }

      if (response.status === 204 || response.status === 201) {
        return undefined as any;
      }

      throw new ApiError(response.data.error, response.debugResponse);
    } else if (this.isDown) {
      for (const rec of this.errorRecoveryHandlers) {
        rec();
      }
      this.isDown = false;
    }

    return response.data as Return;
  }

  getSiteSlug() {
    return this.publicSiteSlug;
  }

  async publicRequest<Return, Query = any, Body = any>(
    endpoint: string,
    query?: Query,
    {
      method = 'GET',
      body,
      jwt = this.getJwt(),
    }: {
      method?: 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';
      body?: Body;
      jwt?: string;
    } = {}
  ) {
    if (!this.publicSiteSlug) {
      throw new Error('Site slug not found');
    }

    const queryString = query ? `?${stringify(query, { arrayFormat: 'comma' })}` : '';

    return this.request<Return, Body>(`/s/${this.publicSiteSlug}${endpoint}${queryString}`, {
      method,
      body,
      jwt,
      publicRequest: true,
    });
  }

  asUser(
    user: { userId?: number; siteId?: number; userName?: string },
    options: { siteSlug?: string },
    withExtensions: true
  ): ApiClient;
  asUser(
    user: { userId?: number; siteId?: number; userName?: string },
    options?: { siteSlug?: string }
  ): ApiClientWithoutExtensions;
  asUser(
    user: { userId?: number; siteId?: number; userName?: string },
    options?: { siteSlug?: string },
    withExtensions?: boolean
  ): ApiClientWithoutExtensions {
    const userApi = new ApiClient({
      gateway: this.gateway,
      jwt: this.getJwt(),
      asUser: user,
      customerFetcher: this.fetcher,
      publicSiteSlug: options && options.siteSlug ? options.siteSlug : this.publicSiteSlug,
      withoutExtensions: !withExtensions,
    });
    userApi.setRuntimeDebugEnabled(this.runtimeDebugEnabled);

    return userApi;
  }

  async asUserWithExtensions<T = void>(
    callback: (api: ApiClient) => Promise<T>,
    user: { userId?: number; siteId?: number; userName?: string },
    options: { siteSlug?: string } = {}
  ): Promise<T> {
    const userApi = this.asUser(user, options, true);
    try {
      return await callback(userApi);
    } finally {
      userApi.dispose();
    }
  }

  async listApiKeys() {
    return this.request<{
      keys: Array<{
        label: string;
        user_id: number;
        user_name: string;
        client_id: string;
        scope: string[];
        created_at: string;
        last_used: string | null;
      }>;
    }>(`/api/madoc/system/api-keys`);
  }

  async generateApiKey(apiKey: ApiKey) {
    return this.request<{ clientId: string; clientSecret: string }>(`/api/madoc/system/api-keys`, {
      method: 'POST',
      body: apiKey,
    });
  }
  async deleteApiKey(clientId: string) {
    return this.request<{ clientId: string; clientSecret: string }>(`/api/madoc/system/api-keys/${clientId}`, {
      method: 'DELETE',
    });
  }

  async getPm2Status() {
    return this.request<Pm2StatusResponse>(`/api/madoc/pm2/list`);
  }

  async startIIIFBackfill() {
    return this.request<IIIFBackfillTask & { id: string }>(`/api/madoc/system/iiif-backfill`, { method: 'POST' });
  }

  async getIIIFBackfillStatus() {
    return this.request<{ task?: IIIFBackfillTask & { id: string } }>(`/api/madoc/system/iiif-backfill`);
  }

  getPm2LogsUrl(processId: number, lines = 100) {
    const slug = this.getSiteSlug();
    invariant(slug, 'Site slug not found');
    return this.resolveUrl(`/s/${slug}/madoc/api/pm2/${processId}/logs?${stringify({ lines })}`);
  }

  async pm2Restart(service: 'auth' | 'queue' | 'madoc' | 'scheduler') {
    return this.request<{ success: true }>(`/api/madoc/pm2/restart/${service}`, { method: 'POST' });
  }

  async getQueueStatus(options: { limit?: number; includeCompleted?: boolean } = {}) {
    const query = stringify({
      limit: options.limit,
      include_completed: options.includeCompleted,
    });
    return this.request<BullMqSnapshot>(`/api/madoc/queue/status${query ? `?${query}` : ''}`);
  }

  async cancelSearchIndexQueue() {
    return this.request<BullMqCancelSearchIndexResult>(`/api/madoc/queue/cancel-search-index`, {
      method: 'POST',
    });
  }

  async resumeQueue() {
    return this.request<BullMqResumeQueueResult>(`/api/madoc/queue/resume`, {
      method: 'POST',
    });
  }

  async getMetadataKeys() {
    return this.request<{ metadata: Array<{ label: string; language: string; total_items: number }> }>(
      `/api/madoc/iiif/metadata-keys`
    );
  }
  async getMetadataValues(label: string) {
    return this.request<{ values: Array<{ value: string; label: string; language: string; total_items: number }> }>(
      `/api/madoc/iiif/metadata-values?label=${label}`
    );
  }

  async getAnalytics(query: AnalyticsQuery = {}) {
    return this.request<AnalyticsReport>(`/api/madoc/analytics?${stringify(query)}`);
  }

  async recordPageView(body: RecordPageViewRequest) {
    return this.publicRequest<void>('/madoc/api/analytics/page-view', undefined, { method: 'POST', body });
  }

  async getStatistics() {
    return this.request<{ collections: number; manifests: number; canvases: number; projects: number }>(
      `/api/madoc/iiif/statistics`
    );
  }

  // Projects.
  async getProjects(
    page?: number,
    query: { root_task_id?: string; published?: boolean; capture_model_id?: string } = {}
  ) {
    return this.request<ProjectList>(`/api/madoc/projects?${stringify({ page, ...query })}`);
  }

  async getProject(id: number | string, query?: { published?: boolean }) {
    return this.request<ProjectFull>(`/api/madoc/projects/${id}${query ? `?${stringify(query)}` : ''}`);
  }

  async getProjectSearchIndexes(id: number | string) {
    return this.request<ProjectSearchIndexConfiguration>(`/api/madoc/projects/${id}/search-indexes`);
  }

  async createProjectSearchIndex(id: number | string, request: ProjectSearchIndexRequest) {
    return this.request<ProjectSearchIndexDefinition>(`/api/madoc/projects/${id}/search-indexes`, {
      method: 'POST',
      body: request,
    });
  }

  async updateProjectSearchIndex(id: number | string, indexId: string, request: ProjectSearchIndexRequest) {
    return this.request<ProjectSearchIndexDefinition>(`/api/madoc/projects/${id}/search-indexes/${indexId}`, {
      method: 'PUT',
      body: request,
    });
  }

  async deleteProjectSearchIndex(id: number | string, indexId: string) {
    return this.request(`/api/madoc/projects/${id}/search-indexes/${indexId}`, { method: 'DELETE' });
  }

  async reindexProjectSearchIndex(id: number | string, indexId: string) {
    return this.request<SearchIndexTask>(`/api/madoc/projects/${id}/search-indexes/${indexId}/reindex`, {
      method: 'POST',
    });
  }

  async indexProjectSearchIndex(id: number | string, indexId: string) {
    return this.request<{ indexed: number; collection: string; warnings: string[] }>(
      `/api/madoc/projects/${id}/search-indexes/${indexId}/index`,
      { method: 'POST' }
    );
  }

  async getPublicProjectSearchIndexes(projectSlug: string) {
    return this.publicRequest<PublicProjectSearchIndex[]>(
      `/madoc/api/projects/${encodeURIComponent(projectSlug)}/search-indexes`
    );
  }

  async getProjectMetadata(id: number) {
    return this.request<GetMetadata>(`/api/madoc/projects/${id}/metadata`);
  }

  async getProjectByTaskId(id: string) {
    return this.request<Project>(`/api/madoc/project-by-task/${id}`);
  }

  async getProjectSVG(id: string | number, taskId: string) {
    return this.request<{ svg: string; empty: false } | { empty: true; svg?: never }>(
      `/api/madoc/projects/${id}/tasks/${taskId}/preview-svg`
    );
  }

  async getProjectStructure(id: number) {
    return this.request<{
      collectionId: number;
      items: ItemStructureListItem[];
    }>(`/api/madoc/projects/${id}/structure`);
  }

  async getProjectTask(id: string | number) {
    return this.request<{
      id: string;
      task_id: string;
      status: number;
    }>(`/api/madoc/projects/${id}/task`);
  }

  async getProjectModel(projectId: string | number, subject: string) {
    return this.request<{
      subject: string;
      resource: { id: number; type: string };
      baseModel: string;
      model: null | {
        label: string;
        id: string;
      };
    }>(`/api/madoc/projects/${projectId}/models/${subject}`);
  }

  async createProject(project: CreateProject) {
    return this.request<any>(`/api/madoc/projects`, {
      method: 'POST',
      body: project,
    });
  }

  async createProjectExport(id: string, options: ProjectExportCreateInput) {
    return this.request<{ task: ExportResourceTask }>(`/api/madoc/projects/${id}/export`, {
      method: 'POST',
      body: options,
    });
  }

  async retryProjectExport(id: string, taskId: string) {
    return this.request<{ task: ExportResourceTask }>(
      `/api/madoc/projects/${encodeURIComponent(id)}/export/${encodeURIComponent(taskId)}/retry`,
      { method: 'POST' }
    );
  }

  async removeProjectExport(id: string, taskId: string) {
    await this.request<void>(`/api/madoc/projects/${encodeURIComponent(id)}/export/${encodeURIComponent(taskId)}`, {
      method: 'DELETE',
    });
  }

  getProjectExportDownloadUrl(id: string, taskId: string) {
    return this.projectExportFileUrl(id, taskId, 'download');
  }

  getProjectExportErrorsUrl(id: string, taskId: string) {
    return this.projectExportFileUrl(id, taskId, 'errors');
  }

  private projectExportFileUrl(id: string, taskId: string, file: 'download' | 'errors') {
    const site = this.getSiteSlug();
    return `/s/${encodeURIComponent(site || 'default')}/madoc/api/projects/${encodeURIComponent(id)}/export/${encodeURIComponent(taskId)}/${file}`;
  }

  async getProjectDeletionSummary(id: number) {
    return this.request<ProjectDeletionSummary>(`/api/madoc/projects/${id}/deletion-summary`);
  }

  async updateProjectMetadata(id: number, metadata: MetadataUpdate) {
    return this.request<any>(`/api/madoc/projects/${id}/metadata`, {
      method: 'PUT',
      body: {
        metadata,
      },
    });
  }

  async updateProjectTemplateConfig(
    id: string | number,
    template_config: TabularProjectTemplateConfig | Record<string, unknown> | null
  ) {
    return this.request<any>(`/api/madoc/projects/${id}/template-config`, {
      method: 'PUT',
      body: {
        template_config,
      },
    });
  }

  async patchTabularProjectMetadata(id: number, metadata: TabularProjectMetadataUpdate) {
    return this.request<void>(`/api/madoc/projects/${id}/template-config`, {
      method: 'PATCH',
      body: metadata,
    });
  }

  async updateProjectStatus(id: number, status: number) {
    return this.request<any>(`/api/madoc/projects/${id}/status`, {
      method: 'PUT',
      body: {
        status,
      },
    });
  }

  async updateProjectDuration(id: number, endDate: Date) {
    return this.request<any>(`/api/madoc/projects/${id}/duration`, {
      method: 'PUT',
      body: {
        endDate: endDate.toISOString(),
      },
    });
  }

  async updateProjectBanner(id: string | number, banner: string | null) {
    return this.request<any>(`/api/madoc/projects/${id}/banner`, {
      method: 'PUT',
      body: {
        banner,
      },
    });
  }

  async updateProjectAnnotationStyle(id: string | number, style_id: number) {
    return this.request(`/api/madoc/projects/${id}/annotation-style`, {
      method: 'PUT',
      body: { style_id },
    });
  }

  async listProjectUpdates(id: string | number) {
    return this.request<{ updates: ProjectUpdate[] }>(`/api/madoc/projects/${id}/updates`);
  }

  async getLatestProjectUpdate(id: string | number): Promise<ProjectUpdate | null> {
    const response = await this.request<{ updates: ProjectUpdate[] }>(`/api/madoc/projects/${id}/updates?latest=true`);
    return response?.updates[0] || null;
  }

  async createProjectUpdate(id: string | number, update: CreateProjectUpdate) {
    return this.request<ProjectUpdate>(`/api/madoc/projects/${id}/updates`, {
      method: 'POST',
      body: update,
    });
  }

  async updateProjectUpdate(id: string | number, updateId: string | number, update: CreateProjectUpdate) {
    return this.request<ProjectUpdate>(`/api/madoc/projects/${id}/updates/${updateId}`, {
      method: 'PUT',
      body: update,
    });
  }

  async deleteProjectUpdate(id: string | number, updateId: string | number) {
    return this.request<{ success: true }>(`/api/madoc/projects/${id}/updates/${updateId}`, {
      method: 'DELETE',
    });
  }

  async listProjectMembers(id: string | number) {
    return this.request<{ members: ProjectMember[] }>(`/api/madoc/projects/${id}/members`);
  }

  async getProjectMemberEmails(id: string | number) {
    return this.request<{ users: Array<{ id: number; name: string; email: string }> }>(
      `/api/madoc/projects/${id}/member-emails`
    );
  }

  async addProjectMember(id: string | number, userId: string | number, role?: ProjectMember['role']) {
    return this.request<{ success: boolean }>(`/api/madoc/projects/${id}/members`, {
      method: 'POST',
      body: {
        user_id: userId,
        role,
      },
    });
  }

  async updateUsersProjectRole(id: string | number, userId: string | number, role: ProjectMember['role']) {
    return this.request<{ success: boolean }>(`/api/madoc/projects/${id}/members/${userId}`, {
      method: 'PUT',
      body: {
        role,
      },
    });
  }

  async removeProjectMember(id: string | number, userId: string | number) {
    return this.request<{ success: boolean }>(`/api/madoc/projects/${id}/members/${userId}`, {
      method: 'DELETE',
    });
  }

  async getAllProjectFeedback(id: string | number) {
    return this.request<{ feedback: ProjectFeedback[] }>(`/api/madoc/projects/${id}/feedback`);
  }

  async addProjectFeedback(id: string | number, feedback: string) {
    return this.request<ProjectFeedback>(`/api/madoc/projects/${id}/feedback`, {
      method: 'POST',
      body: {
        feedback,
      },
    });
  }

  async deleteProjectFeedback(id: string | number, feedbackId: string | number) {
    return this.request(`/api/madoc/projects/${id}/feedback/${feedbackId}`, {
      method: 'DELETE',
    });
  }

  async exportProject(id: number) {
    return this.request<JsonProjectTemplate>(`/api/madoc/projects/${id}/export`);
  }

  async createResourceClaim(projectId: string | number, claim: ResourceClaim) {
    return this.request<{ claim: CrowdsourcingTask }>(`/api/madoc/projects/${projectId}/claim`, {
      method: 'POST',
      body: claim,
    });
  }

  async prepareResourceClaim(projectId: string | number, claim: ResourceClaim) {
    return this.request<{ claim: CrowdsourcingTask; model?: { id: string } }>(
      `/api/madoc/projects/${projectId}/prepare-claim`,
      {
        method: 'POST',
        body: claim,
      }
    );
  }

  async submitManifestClaim(projectId: string | number, manifestId: string | number, taskId: string) {
    return this.request<void>(`/api/madoc/projects/${projectId}/manifests/${manifestId}/claims/${taskId}/submit`, {
      method: 'POST',
    });
  }

  async saveResourceClaim(projectId: string | number, taskId: string, body: { status: number; revisionId?: string }) {
    return this.request<{ claim: CrowdsourcingTask }>(`/api/madoc/projects/${projectId}/claim/${taskId}`, {
      method: 'POST',
      body,
    });
  }

  async revokeResourceClaimOnCanvas(
    projectId: string | number,
    claim: { taskId: string; canvasId: number; manifestId?: number; userId?: number }
  ) {
    return this.request<void>(`/api/madoc/projects/${projectId}/revoke-claim`, {
      method: 'POST',
      body: claim,
    });
  }

  async revokeResourceClaimOnManifest(projectId: string | number, manifestId: number) {
    return this.request<{ claim: CrowdsourcingTask }>(`/api/madoc/projects/${projectId}/revoke-claim`, {
      method: 'POST',
      body: {
        manifestId,
      },
    });
  }

  async submitToCuratedFeed(projectId: string | number, manifestId: number) {
    return this.request(`/api/madoc/projects/${projectId}/feeds/curated`, {
      method: 'POST',
      body: {
        manifestId,
      },
    });
  }

  async submitToManifestFeed(projectId: string | number, manifestId: number) {
    return this.request(`/api/madoc/projects/${projectId}/feeds/manifest`, {
      method: 'POST',
      body: {
        manifestId,
      },
    });
  }

  async deleteProject(projectId: number) {
    return this.request<any>(`/api/madoc/projects/${projectId}`, {
      method: 'DELETE',
    });
  }

  // Locale.
  async getSiteLocales() {
    return this.publicRequest<ListLocalisationsResponse>(`/madoc/api/locales`);
  }
  async getSiteLocale(code: string, namespace?: string, withTemplate?: boolean) {
    return this.publicRequest<Record<string, string>>(
      `/madoc/api/locales/${code}${namespace ? `/${namespace}` : ''}${withTemplate ? `?show_empty=true` : ''}`
    );
  }
  async getLocaleAnalysis() {
    return this.request<{
      metadata: Array<{ language: string; totals: number }>;
    }>(`/api/madoc/locales/analysis`);
  }

  async getLocale(code: string, namespace?: string, withTemplate?: boolean, contentOnly?: boolean) {
    const query = stringify({
      show_empty: withTemplate || undefined,
      content_only: contentOnly || undefined,
    });
    return this.request<GetLocalisationResponse>(
      `/api/madoc/locales/${code}${namespace ? `/${namespace}` : ''}${query ? `?${query}` : ''}`
    );
  }

  async updateLocale(code: string, json: any, namespace?: string) {
    return this.request<GetLocalisationResponse>(`/api/madoc/locales/${code}${namespace ? `/${namespace}` : ''}`, {
      method: 'POST',
      body: json,
    });
  }

  async updateLocalePreferences({
    displayLanguages,
    contentLanguages,
  }: {
    displayLanguages?: string[];
    contentLanguages?: string[];
  }) {
    return this.request<GetLocalisationResponse>(`/api/madoc/locales`, {
      method: 'PATCH',
      body: {
        displayLanguages,
        contentLanguages,
      },
    });
  }

  // Config service.
  async addConfiguration(service: string, context: string[], value: any) {
    return this.request<any>(`/api/configurator/`, {
      method: 'POST',
      body: {
        service: service,
        config_context: context,
        config_data: value,
      },
    });
  }

  async replaceConfiguration(id: string, eTag: string, value: any) {
    return this.request<any>(`/api/configurator/${id}/`, {
      method: 'PUT',
      body: value,
      headers: {
        'If-Match': eTag,
      },
    });
  }

  async getSingleConfigurationRaw(id: string) {
    return this.request<Response>(`/api/configurator/${id}/`, {
      raw: true,
    });
  }

  async getConfiguration<T = any>(service: string, context: string[]) {
    return this.request<ConfigResponse<T>>(
      `/api/configurator/query?${stringify({ context, service }, { arrayFormat: 'none' })}`
    );
  }

  async getProjectConfiguration(
    projectId: number | string,
    siteUrn: string,
    defaults: ProjectConfiguration
  ): Promise<ProjectConfiguration> {
    const scope = [siteUrn, `urn:madoc:project:${projectId}`];
    const { effective } = await configurationLayers(
      keys => this.getConfiguration<Partial<ProjectConfiguration>>('madoc', keys),
      scope,
      defaults
    );
    return effective;
  }

  async getSettingsConfiguration(projectId?: string) {
    return this.request<SettingsConfigurationSnapshot>(`/api/madoc/configuration${projectId ? `?project_id=${encodeURIComponent(projectId)}` : ''}`);
  }

  async updateSettingsConfiguration(update: SettingsConfigurationUpdate, version: string, projectId?: string) {
    return this.request<SettingsConfigurationSnapshot>(
      `/api/madoc/configuration${projectId ? `?project_id=${encodeURIComponent(projectId)}` : ''}`,
      { method: 'PATCH', headers: { 'If-Match': `"${version}"` }, body: update }
    );
  }

  async getModelConfiguration(query: import('../routes/site/site-model-configuration').SiteModelConfigurationQuery) {
    return this.request<ConfigInjectionSettings>(`/api/madoc/configuration/model?${stringify(query)}`);
  }

  async saveSiteConfiguration(config: ProjectConfiguration, query?: { project_id?: number; collection_id?: number }) {
    return this.request<ProjectConfiguration>(`/api/madoc/configuration${query ? `?${stringify(query)}` : ''}`, {
      method: 'POST',
      body: config,
    });
  }

  async saveFacetConfiguration(facets: FacetConfig[]) {
    return this.request<{ facets: FacetConfig[] }>(`/api/madoc/configuration/search-facets`, {
      method: 'POST',
      body: { facets },
    });
  }

  async saveMetadataConfiguration(metadata: FacetConfig[]) {
    return this.request<{ metadata: FacetConfig[] }>(`/api/madoc/configuration/metadata`, {
      method: 'POST',
      body: { metadata },
    });
  }

  /// Search

  async search(searchTerm: string, pageQuery = 1, facetType?: string, facetValue?: string) {
    // Facet Types these are just one at a time for now, may switch to a post query with the json if a list!
    if (!searchTerm)
      return {
        results: [],
        pagination: {
          page: 1,
          totalResults: 0,
          totalPages: 1,
        },
        facets: [],
      };
    return await this.request<SearchResponse>(
      `${getSearchQueryEndpoint()}?${stringify({ fulltext: searchTerm, page: pageQuery, facetType, facetValue })}`
    );
  }

  async getSearchQuery(query: SearchQuery, page = 1, madoc_id?: string) {
    return this.searchQuery(query, page, madoc_id);
  }

  // IIIF.
  async getCollections(page = 0, parent?: number, onlyPublished?: boolean) {
    return this.request<CollectionListResponse>(
      `/api/madoc/iiif/collections?${stringify({ page, parent, published: onlyPublished })}`
    );
  }

  async getCollectionDeletionSummary(id: number) {
    return this.request<CollectionDeletionSummary>(`/api/madoc/iiif/collections/${id}/deletion-summary`);
  }

  async getManifests(
    page = 0,
    {
      parent,
      filter,
      query,
      onlyPublished,
    }: { parent?: number; filter?: string; query?: string; onlyPublished?: boolean } = {}
  ) {
    return this.request<ManifestListResponse>(
      `/api/madoc/iiif/manifests?${stringify({ page, parent, filter, query, published: onlyPublished })}`
    );
  }

  async getManifestProjects(id: number, query?: { published?: boolean }) {
    return this.request<{ projects: ProjectSnippet[] }>(
      `/api/madoc/iiif/manifests/${id}/projects${query ? `?${stringify(query)}` : ''}`
    );
  }

  async getManifestLinking(id: number) {
    return this.request<{ linking: ResourceLinkResponse[] }>(`/api/madoc/iiif/manifests/${id}/linking`);
  }

  async getManifestCanvasLinking(
    id: number,
    query: { source?: string; format?: string; type?: string; property?: string; resource_id?: number } = {}
  ) {
    return this.request<{ linking: ResourceLinkResponse[] }>(
      `/api/madoc/iiif/manifests/${id}/canvas-linking${query ? `?${stringify(query)}` : ``}`
    );
  }

  async convertAltoToCaptureModel(alto: string) {
    return this.request<any>(`/api/okra/convert/mets-alto`, {
      method: 'POST',
      body: {
        ocr_data: alto,
      },
    });
  }

  async convertHOCRToCaptureModel(hocr: string) {
    return this.request<any>(`/api/okra/convert/hocr`, {
      method: 'POST',
      body: {
        ocr_data: hocr,
      },
    });
  }

  async createCollection(collection: Partial<CollectionNormalized>, taskId?: string, flat?: boolean) {
    return this.request<{ id: number }, CreateCollection>(`/api/madoc/iiif/collections`, {
      body: {
        collection: collection,
        taskId,
        flat,
      },
      method: 'POST',
    });
  }

  async deleteCollection(id: number, query?: { recursive?: boolean }): Promise<void> {
    return this.request(`/api/madoc/iiif/collections/${id}${query ? `?${stringify(query)}` : ''}`, {
      method: 'DELETE',
    });
  }

  async getCollectionProjects(id: number, query?: { published?: boolean }) {
    return this.request<{ projects: ProjectSnippet[] }>(
      `/api/madoc/iiif/collections/${id}/projects${query ? `?${stringify(query)}` : ''}`
    );
  }

  async getCollectionStatistics(id: number) {
    return this.request<{ manifests: number; canvases: number }>(`/api/madoc/iiif/collections/${id}/statistics`);
  }

  async getAnnotationPages(resourceId: number, summary = false) {
    return this.request<{ pages: AnnotationPageRecord[] }>(
      `/api/madoc/iiif/resources/${resourceId}/annotations${summary ? '?summary=true' : ''}`
    );
  }

  async addAnnotationPage(resourceId: number, body: AnnotationPageInput) {
    return this.request<AnnotationPageRecord>(`/api/madoc/iiif/resources/${resourceId}/annotations`, {
      method: 'POST',
      body,
    });
  }

  async updateAnnotationPage(resourceId: number, pageId: number, body: AnnotationPageInput) {
    return this.request<AnnotationPageRecord>(`/api/madoc/iiif/resources/${resourceId}/annotations/${pageId}`, {
      method: 'PUT',
      body,
    });
  }

  async deleteAnnotationPage(resourceId: number, pageId: number) {
    return this.request(`/api/madoc/iiif/resources/${resourceId}/annotations/${pageId}`, { method: 'DELETE' });
  }

  async refreshAnnotationPage(resourceId: number, pageId: number) {
    return this.request<AnnotationPageRecord>(`/api/madoc/iiif/resources/${resourceId}/annotations/${pageId}/refresh`, {
      method: 'POST',
    });
  }

  async completeAnnotationPage(resourceId: number, pageId: number, body: CompleteAnnotationPageRequest) {
    return this.request(`/api/madoc/iiif/resources/${resourceId}/annotations/${pageId}/complete`, {
      method: 'POST',
      body,
    });
  }

  async importIIIFProperties(resourceId: number, resource: JsonObject, includeCanvases = false) {
    return this.request(`/api/madoc/iiif/resources/${resourceId}/iiif-properties`, {
      method: 'POST',
      body: { resource, includeCanvases },
    });
  }

  async backfillIIIFProperties(resourceId: number) {
    return this.request<BaseTask>(`/api/madoc/iiif/resources/${resourceId}/iiif-backfill`, { method: 'POST' });
  }

  async createManifest(manifest: Partial<Manifest>, taskId?: string) {
    return this.request<{ id: number }, CreateManifest>(`/api/madoc/iiif/manifests`, {
      method: 'POST',
      body: {
        manifest,
        taskId,
      },
    });
  }

  async createCanvas(canvas: Partial<CanvasNormalized>, thumbnail?: string, source?: string) {
    return this.request<{ id: number }, CreateCanvas>(`/api/madoc/iiif/canvases`, {
      method: 'POST',
      body: {
        canvas,
        thumbnail,
      },
    });
  }

  async getCollectionById(
    id: number,
    page = 0,
    type?: 'manifest' | 'collection',
    excluded?: number[],
    onlyPublished?: boolean
  ) {
    if (excluded && excluded.length) {
      return this.request<CollectionFull>(
        `/api/madoc/iiif/collections-bulk/${id}${
          page || type || typeof onlyPublished !== 'undefined'
            ? `?${stringify({ type, page, published: onlyPublished })}`
            : ''
        }`,
        {
          body: {
            excluded,
          },
          method: 'POST',
        }
      );
    }

    return this.request<CollectionFull>(
      `/api/madoc/iiif/collections/${id}${
        page || type || excluded || typeof onlyPublished !== 'undefined'
          ? `?${stringify({ type, page, excluded, published: onlyPublished })}`
          : ''
      }`
    );
  }

  async getCollectionStructure(id: number) {
    return await this.request<ItemStructureList>(`/api/madoc/iiif/collections/${id}/structure`);
  }

  async updateCollectionStructure(id: number, item_ids: number[]) {
    return this.request<void, UpdateStructureList>(`/api/madoc/iiif/collections/${id}/structure`, {
      body: {
        item_ids,
      },
      method: 'PUT',
    });
  }

  async getManifestStructure(id: number) {
    return await this.request<ItemStructureList>(`/api/madoc/iiif/manifests/${id}/structure`);
  }

  async updateManifestStructure(id: number, item_ids: number[]) {
    return this.request<void, UpdateStructureList>(`/api/madoc/iiif/manifests/${id}/structure`, {
      body: {
        item_ids,
      },
      method: 'PUT',
    });
  }

  async updateManifestDetails(id: number, details: UpdateManifestDetailsRequest) {
    return this.request<void, UpdateManifestDetailsRequest>(`/api/madoc/iiif/manifests/${id}/details`, {
      body: details,
      method: 'PUT',
    });
  }

  async updateCanvasDetails(id: number, details: UpdateResourceDetailsRequest) {
    return this.request<void, UpdateResourceDetailsRequest>(`/api/madoc/iiif/canvases/${id}/details`, {
      body: details,
      method: 'PUT',
    });
  }

  async getManifestByCaptureModel(captureModel: CaptureModel, page = 0, excluded?: number[]) {
    const target = captureModel.target?.find(t => t.type.toLowerCase() === 'manifest');

    invariant(captureModel.id, 'Missing capture model id');
    invariant(target, 'Missing target on model');

    const manifestUrn = parseUrn(target.id);

    invariant(manifestUrn, 'Missing or invalid manifest ID');

    return this.getManifestById(manifestUrn.id, page, excluded);
  }

  async getManifestById(id: number, page = 0, excluded?: number[]) {
    const query = page || excluded ? `?${stringify({ page, excluded }, { arrayFormat: 'comma' })}` : '';
    return this.request<ManifestFull>(`/api/madoc/iiif/manifests/${id}${query}`);
  }

  async getManifestDeletionSummary(id: number) {
    return this.request<ManifestDeletionSummary>(`/api/madoc/iiif/manifests/${id}/deletion-summary`);
  }

  async deleteManifest(id: number): Promise<void> {
    return this.request(`/api/madoc/iiif/manifests/${id}`, {
      method: 'DELETE',
    });
  }

  async getManifestCollections(id: number, query?: { project_id?: number; flat?: boolean }) {
    return this.request<{ collections: number[] }>(
      `/api/madoc/iiif/manifests/${id}/collections${query ? `?${stringify(query)}` : ''}`
    );
  }

  async getCollectionMetadata(id: number) {
    return this.request<GetMetadata>(`/api/madoc/iiif/collections/${id}/metadata`);
  }

  async getManifestMetadata(id: number) {
    return this.request<GetMetadata>(`/api/madoc/iiif/manifests/${id}/metadata`);
  }

  async getSiteCanvasMetadata(id: number) {
    return this.publicRequest<GetMetadata>(`/madoc/api/canvases/${id}/metadata`);
  }

  async getSiteManifestMetadata(id: number) {
    return this.publicRequest<GetMetadata>(`/madoc/api/manifests/${id}/metadata`);
  }

  async getSiteCollectionMetadata(id: number) {
    return this.publicRequest<GetMetadata>(`/madoc/api/collections/${id}/metadata`);
  }

  async autocompleteManifests(q: string, project_id?: string, blacklist_ids?: number[], page = 1) {
    return this.request<Array<{ id: number; label: string }>>(
      `/api/madoc/iiif/autocomplete/manifests?${stringify({ q, project_id, page }, { arrayFormat: 'comma' })}`,
      {
        method: 'POST',
        body: { blacklist_ids },
      }
    );
  }

  async autocompleteCollections(q: string, project_id?: string, blacklist_ids?: number[], page = 1) {
    return this.request<Array<{ id: number; label: string }>>(
      `/api/madoc/iiif/autocomplete/collections?${stringify({ q, project_id, page }, { arrayFormat: 'comma' })}`,
      {
        method: 'POST',
        body: { blacklist_ids },
      }
    );
  }

  async getCanvasMetadata(id: number) {
    return this.request<GetMetadata>(`/api/madoc/iiif/canvases/${id}/metadata`);
  }

  async getCanvasLinking(id: number) {
    return this.request<{ linking: ResourceLinkResponse[] }>(`/api/madoc/iiif/canvases/${id}/linking`);
  }

  async getCanvasPlaintext(id: number) {
    return this.request<{ found: boolean; transcription?: string; source?: string }>(
      `/api/madoc/iiif/canvases/${id}/plaintext`
    );
  }

  async getCanvasDeletionSummary(id: number) {
    return this.request<CanvasDeletionSummary>(`/api/madoc/iiif/canvases/${id}/deletion-summary`);
  }

  async deleteCanvas(id: number): Promise<void> {
    return this.request(`/api/madoc/iiif/canvases/${id}`, {
      method: 'DELETE',
    });
  }

  async updateCollectionMetadata(id: number, request: MetadataUpdate) {
    return this.request<void>(`/api/madoc/iiif/collections/${id}/metadata`, {
      method: 'PUT',
      body: request,
    });
  }

  async updateManifestMetadata(id: number, request: MetadataUpdate) {
    return this.request<void>(`/api/madoc/iiif/manifests/${id}/metadata`, {
      method: 'PUT',
      body: request,
    });
  }

  async publishManifest(id: number, isPublished = true) {
    return this.request<void>(`/api/madoc/iiif/manifests/${id}/publish`, {
      method: 'POST',
      body: {
        isPublished,
      },
    });
  }

  async publishCollection(id: number, isPublished = true) {
    return this.request<void>(`/api/madoc/iiif/collections/${id}/publish`, {
      method: 'POST',
      body: {
        isPublished,
      },
    });
  }

  async updateCanvasMetadata(id: number, request: MetadataUpdate) {
    return this.request<void>(`/api/madoc/iiif/canvases/${id}/metadata`, {
      method: 'PUT',
      body: request,
    });
  }

  async importCollection(id: string, manifestIds?: string[]) {
    return this.request<ImportCollectionTask>(`/api/madoc/iiif/import/collection`, {
      method: 'POST',
      body: {
        collection: id,
        manifestIds,
      },
    });
  }
  async importManifest(id: string) {
    return this.request<ImportManifestTask>(`/api/madoc/iiif/import/manifest`, {
      method: 'POST',
      body: {
        manifest: id,
      },
    });
  }

  async importManifests(ids: string[]) {
    return this.request<BaseTask>(`/api/madoc/iiif/import/manifest/bulk`, {
      method: 'POST',
      body: {
        manifests: ids,
      },
    });
  }

  async importManifestOcr(id: number, label: string) {
    return this.request<ImportManifestTask>(`/api/madoc/iiif/import/manifest-ocr`, {
      method: 'POST',
      body: {
        manifestId: id,
        label,
      },
    });
  }
  async getCanvasById(id: number) {
    return this.request<CanvasFull>(`/api/madoc/iiif/canvases/${id}`);
  }

  async getCanvasSource(source: string) {
    return this.request<{ id: number }>(`/api/madoc/iiif/canvas-source?source_id=${source}`);
  }

  async getCanvasManifests(id: number, query?: { project_id?: number }) {
    return this.request<{ manifests: number[] }>(
      `/api/madoc/iiif/canvases/${id}/manifests${query ? `?${stringify(query)}` : ''}`
    );
  }

  async addLinkToResource(link: {
    link: ResourceLinkResponse['link'];
    property: string;
    source?: string;
    label?: string;
    resource_id: string;
  }) {
    return this.request<ResourceLinkResponse>(`/api/madoc/iiif/linking`, {
      method: 'POST',
      body: link,
    });
  }

  // User API
  async getUser(id: number) {
    return this.publicRequest<PublicUserProfile>(`/madoc/api/users/${id}`);
  }

  async getAutomatedUsers() {
    return this.request<{ users: SiteUser[] }>(`/api/madoc/manage-site/bots`);
  }

  // Capture model API.

  /**
   * @deprecated use api.crowdsourcing.getCaptureModel() instead
   */
  async getCaptureModel(id: string, query?: { author?: string; published?: boolean; debug?: boolean }) {
    return this.crowdsourcing.getCaptureModel(id, query);
  }

  /**
   * @deprecated use api.crowdsourcing.getAllCaptureModels() instead
   */
  async getAllCaptureModels(query?: {
    target_id?: string;
    target_type?: string;
    derived_from?: string;
    all_derivatives?: boolean;
    page?: number;
    _all?: boolean;
  }) {
    return this.crowdsourcing.getAllCaptureModels(query);
  }

  /**
   * @deprecated use api.crowdsourcing.updateCaptureModel() instead
   */
  async updateCaptureModel(id: string, captureModel: CaptureModel) {
    return this.crowdsourcing.updateCaptureModel(id, captureModel);
  }

  /**
   * @deprecated use api.crowdsourcing.searchPublishedModelFields() instead
   */
  async searchPublishedModelFields(
    target: { canvas?: string; manifest?: string; collection?: string },
    query: string,
    filters: {
      field_type?: string;
      selector_type?: string;
      parent_property?: string;
      capture_model_id?: string;
    }
  ) {
    return this.crowdsourcing.searchPublishedModelFields(target, query, filters);
  }

  /**
   * @deprecated use api.crowdsourcing.createCaptureModelFromTemplate() instead
   */
  async createCaptureModelFromTemplate(
    model: CaptureModel['document'],
    label?: string,
    options: {
      structure?: CaptureModel['structure'];
      processStructure?: (
        captureModel: Readonly<CaptureModel>
      ) =>
        | Promise<CaptureModel['structure'] | Readonly<CaptureModel['structure']> | undefined | void>
        | CaptureModel['structure']
        | Readonly<CaptureModel['structure']>
        | void
        | undefined;
    } = {}
  ) {
    return this.crowdsourcing.createCaptureModelFromTemplate(model, label, options);
  }

  /**
   * @deprecated use api.crowdsourcing.getCaptureModelDataSources() instead
   */
  getCaptureModelDataSources() {
    return this.crowdsourcing.getDataSources();
  }

  /**
   * @deprecated use api.crowdsourcing.createCaptureModel() instead
   */
  async createCaptureModel(label: string) {
    return this.crowdsourcing.createCaptureModel(label);
  }

  /**
   * @deprecated use api.crowdsourcing.deleteCaptureModel() instead
   */
  async deleteCaptureModel(id: string) {
    return this.crowdsourcing.deleteCaptureModel(id);
  }

  async deleteProjectCaptureModel(projectId: string, id: string) {
    await this.request(`/api/madoc/projects/${projectId}/capture-model/${id}`, {
      method: 'DELETE',
    });
  }

  /**
   * @deprecated use api.crowdsourcing.cloneCaptureModel() instead
   */
  async cloneCaptureModel(
    id: string,
    target: Array<{ id: string; type: string }>,
    template?: { template: ProjectTemplate; config: any }
  ) {
    return this.crowdsourcing.cloneCaptureModel(id, target, template);
  }

  /**
   * @deprecated use api.crowdsourcing.cloneCaptureModelRevision() instead
   */
  async cloneCaptureModelRevision(captureModelId: string, revisionId: string) {
    return this.crowdsourcing.cloneCaptureModelRevision(captureModelId, revisionId);
  }

  /**
   * @deprecated use api.crowdsourcing.createCaptureModelRevision() instead
   */
  async createCaptureModelRevision(req: RevisionRequest, status?: string) {
    return this.crowdsourcing.createCaptureModelRevision(req, status);
  }

  /**
   * @deprecated use api.crowdsourcing.updateCaptureModelRevision() instead
   */
  async updateCaptureModelRevision(req: RevisionRequest, status?: string) {
    return this.crowdsourcing.updateCaptureModelRevision(req, status);
  }

  /**
   * @deprecated use api.crowdsourcing.getCaptureModelRevision() instead
   */
  async getCaptureModelRevision(revisionId: string) {
    return this.crowdsourcing.getCaptureModelRevision(revisionId);
  }

  /**
   * @deprecated use api.crowdsourcing.deleteCaptureModelRevision() instead
   */
  async deleteCaptureModelRevision(revisionRequest: string | RevisionRequest) {
    return this.crowdsourcing.deleteCaptureModelRevision(revisionRequest);
  }

  // Review API
  async reviewRejectSubmission(options: {
    revisionRequest: RevisionRequest;
    message?: string;
    userTaskId: string;
    statusText?: string;
  }) {
    return this.crowdsourcing.reviewRejectSubmission(options);
  }

  /**
   * @deprecated use api.crowdsourcing.reviewRequestChanges() instead
   */
  async reviewRequestChanges(options: {
    message: string;
    revisionRequest: RevisionRequest;
    userTaskId: string;
    statusText?: string;
  }) {
    return this.crowdsourcing.reviewRequestChanges(options);
  }

  /**
   * @deprecated use api.crowdsourcing.reviewPrepareMerge() instead
   */
  async reviewPrepareMerge(options: {
    reviewTaskId: string;
    revision: RevisionRequest;
    toMerge: string[];
    revisionTask: string;
  }) {
    return this.crowdsourcing.reviewPrepareMerge(options);
  }

  /**
   * @deprecated use api.crowdsourcing.reviewApproveSubmission() instead
   */
  async reviewApproveSubmission(options: {
    userTaskId: string;
    revisionRequest: RevisionRequest;
    statusText?: string;
    projectTemplate?: { template: ProjectTemplate; config: any };
  }) {
    return this.crowdsourcing.reviewApproveSubmission(options);
  }

  /**
   * @deprecated use api.crowdsourcing.reviewApproveAndRemoveSubmission() instead
   */
  async reviewApproveAndRemoveSubmission(options: {
    userTaskIds: string[];
    revisionIdsToRemove: string[];
    acceptedRevision: RevisionRequest;
    reviewTaskId: string;
    statusText?: string;
  }) {
    return this.crowdsourcing.reviewApproveAndRemoveSubmission(options);
  }

  /**
   * @deprecated use api.crowdsourcing.reviewMergeSave() instead
   */
  async reviewMergeSave(req: RevisionRequest) {
    // Save capture model revision as normal - no other changes.
    return this.crowdsourcing.reviewMergeSave(req);
  }

  /**
   * @deprecated use api.crowdsourcing.reviewMergeDiscard() instead
   */
  async reviewMergeDiscard(options: {
    revision: RevisionRequest | string;
    reviewTaskId: string;
    merge: CrowdsourcingReviewMerge;
  }) {
    return this.crowdsourcing.reviewMergeDiscard(options);
  }

  /**
   * @deprecated use api.crowdsourcing.reviewMergeApprove() instead
   */
  async reviewMergeApprove(options: {
    revision: RevisionRequest;
    merge: CrowdsourcingReviewMerge;
    reviewTaskId: string;
    toMergeTaskIds: string[];
    toMergeRevisionIds: string[];
  }) {
    return this.crowdsourcing.reviewMergeApprove(options);
  }

  /**
   * @deprecated use api.crowdsourcing.assignUserToReview() instead
   */
  async assignUserToReview(projectId: string | number, reviewId: string) {
    return this.crowdsourcing.assignUserToReview(projectId, reviewId);
  }

  // Personal notes
  async getAllPersonalNotes(project: string | number, page = 1) {
    return this.request<NoteListResponse>(`/api/madoc/projects/${project}/personal-notes?${stringify({ page })}`);
  }

  async getPersonalNote(project: string | number, resourceId: number) {
    return this.request<{ note: string }>(`/api/madoc/projects/${project}/personal-notes/${resourceId}`);
  }

  async updatePersonalNote(project: string | number, resourceId: number, note: string) {
    return this.request(`/api/madoc/projects/${project}/personal-notes/${resourceId}`, {
      method: 'PUT',
      body: {
        note,
      },
    });
  }

  async updateRevisionTask(taskId: string | undefined, task: any) {
    return this.request<{ t: CrowdsourcingTask }>(`/api/madoc/crowdsourcing/task/${taskId}`, {
      method: 'PATCH',
      body: {
        task,
      },
    });
  }

  async updateTaskStatus<Task extends BaseTask>(
    taskId: string,
    availableStatuses: any,
    newStatus: string,
    data: { state?: any; name?: string; description?: string } = {}
  ) {
    const statusIdx = availableStatuses.indexOf(newStatus);

    return this.updateTask<Task>(taskId, {
      status: statusIdx,
      status_text: statusIdx === -1 ? 'error' : availableStatuses[statusIdx],
      ...data,
    } as Partial<Task>);
  }

  async deleteSubtasks(id: string) {
    await this.request(`/api/tasks/${id}/subtasks`, {
      method: 'DELETE',
    });
  }

  async getTaskStats(
    id: string,
    query?: { type?: string; root?: boolean; distinct_subjects?: boolean; user_id?: string }
  ) {
    return this.request<{ statuses: { [status: string]: number }; total: number }>(
      `/api/tasks/${id}/stats${query ? `?${stringify(query)}` : ''}`
    );
  }

  async getTaskAssigneeStats(
    id: string,
    query: { type?: string; root?: boolean; distinct_subjects?: boolean; status?: number } = {}
  ) {
    (query as any).group_by = 'assignee';
    const response = await this.request<{ assignee_id: { [status: string]: number }; total: number }>(
      `/api/tasks/${id}/stats?${stringify(query)}`
    );

    // This might be an old version of the API.
    if (!response || !response.assignee_id) {
      return {
        _old: true,
        total: 0,
        assignee_id: {},
      } as typeof response;
    }
    return response;
  }

  async getAllTaskStats(query?: { type?: string; root?: boolean; distinct_subjects?: boolean; user_id?: string }) {
    return this.request<{ statuses: { [status: string]: number }; total: number }>(
      `/api/tasks/stats${query ? `?${stringify(query)}` : ''}`
    );
  }

  async deleteTask(id: string) {
    await this.request(`/api/tasks/${id}`, {
      method: 'DELETE',
    });
  }

  async batchDeleteTasks(query: { resourceId?: number; subject?: string }) {
    await this.request(`/api/tasks?${stringify(query)}`, {
      method: 'DELETE',
    });
  }

  async randomlyAssignedCanvas(
    projectId: string | number,
    {
      manifestId,
      collectionId,
      claim = true,
    }: { collectionId?: number; manifestId?: number; type?: string; claim?: boolean } = {}
  ) {
    return this.request<{
      remainingTasks: number;
      canvas: ItemStructureListItem;
      manifest: number;
      claim: CrowdsourcingTask;
    }>(`/api/madoc/projects/${projectId}/random`, {
      method: 'POST',
      body: {
        collectionId,
        manifestId,
        type: 'canvas',
        claim,
      },
    });
  }

  async randomlyAssignedManifest(
    projectId: string | number,
    { collectionId }: { collectionId?: number; type?: string } = {}
  ) {
    return this.request<{
      remainingTasks: number;
      manifest: number;
      claim: CrowdsourcingTask;
    }>(`/api/madoc/projects/${projectId}/random`, {
      method: 'POST',
      body: {
        collectionId,
        type: 'manifest',
        claim: false,
      },
    });
  }

  async getTaskSubjects(
    id: string,
    subjects?: string[],
    query: { type?: string; assignee?: boolean; assigned_to?: string; status?: number } = {},
    parentTask = false
  ) {
    return this.request<{ subjects: Array<{ subject: string; status: number; assignee_id?: string }> }>(
      `/api/tasks/${id}/subjects?${stringify(query)}`,
      {
        method: 'POST',
        body: {
          parentTask,
          subjects,
        },
      }
    );
  }

  async getTask<Task extends BaseTask = BaseTask>(
    id: string,
    query?: {
      all?: boolean;
      status?: number;
      type?: string;
      page?: number;
      assignee?: boolean;
      detail?: boolean;
      subjects?: string[];
      root_statistics?: boolean;
    }
  ) {
    return this.request<Task & { id: string }>(
      `/api/tasks/${id}${query ? `?${stringify(query, { arrayFormat: 'bracket' })}` : ``}`
    );
  }

  /**
   * @deprecated use getTask instead.
   */
  async getTaskById<Task extends BaseTask>(
    id: string,
    all = true,
    status?: number,
    type?: string,
    page?: number,
    assignee?: boolean,
    detail?: boolean
  ) {
    return this.request<Task & { id: string }>(`/api/tasks/${id}?${stringify({ page, all, assignee, detail })}`);
  }

  async userAutocomplete(q: string, roles?: string[]) {
    return this.request<{
      users: Array<{
        id: number;
        name: string;
        role?: string;
      }>;
    }>(`/api/madoc/manage-site/users/search?${stringify({ q, roles }, { arrayFormat: 'comma' })}`, {
      method: 'GET',
    });
  }

  async assignUserToTask(id: string, user: { id: string; name?: string }) {
    return this.updateTask(id, {
      assignee: user,
      status: 1,
      status_text: 'accepted',
    });
  }

  async getTasksByStatus<Task extends BaseTask>(status: number) {
    return this.request<{ tasks: Task[] }>(`/api/tasks/?status=${status}`);
  }

  async getTasksBySubject<Task extends BaseTask>(subject: string) {
    return this.request<{ tasks: Task[] }>(`/api/tasks/?subject=${subject}`);
  }

  async getTasksByType<Task extends BaseTask>(type: Task['type']) {
    return this.request<{ tasks: Task[] }>(`/api/tasks/?type=${type}`);
  }

  async updateTask<Task extends BaseTask>(id: string | undefined, task: Partial<Task>) {
    if (!id) {
      throw new Error('Task could not be updated');
    }
    return this.request<Task>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: task,
      publicRequest: true,
    });
  }

  async unassignTask(taskId: string) {
    return this.request<BaseTask>(`/api/tasks/${taskId}/unassign`, {
      method: 'POST',
    });
  }

  async createDelegatedRequest<Req extends ApiRequest<any, any>>(request: Req, subject?: string) {
    return this.request(subject ? `/api/madoc/delegated?subject=${subject}` : `/api/madoc/delegated`, {
      method: 'POST',
      body: request,
    });
  }

  async runDelegatedRequest(id: string) {
    return this.request(`/api/madoc/delegated/${id}`, {
      method: 'POST',
    });
  }

  async assignDelegatedRequest(id: string) {
    return this.request(`/api/madoc/delegated/${id}/assign`, {
      method: 'POST',
    });
  }

  async getTasks<TaskType extends BaseTask>(
    page?: number,
    query: {
      all?: boolean;
      all_tasks?: boolean;
      status?: number | number[];
      root_task_id?: string;
      parent_task_id?: string;
      subject_parent?: string;
      subject?: string;
      type?: string;
      detail?: boolean;
      assignee?: string;
      per_page?: number;
      sort_by?: string;
      modified_date_start?: Date;
      modified_date_end?: Date;
      modified_date_interval?: string;
      created_date_start?: Date;
      created_date_end?: Date;
      created_date_interval?: string;
    } = {}
  ) {
    return this.request<{ tasks: TaskType[]; pagination: Pagination }>(
      `/api/tasks?${stringify({ page: page || 1, ...query }, { arrayFormat: 'comma' })}`
    );
  }

  async acceptTask<Task extends BaseTask>(
    id: string,
    options?: {
      omitSubtasks?: boolean;
    }
  ) {
    return this.request<Task>(`/api/tasks/${id}/accept`, {
      method: 'POST',
      body: options,
    });
  }

  async newTask<Task extends BaseTask>(task: Partial<Task>, parentId?: string, customJwt?: string) {
    return this.request<{ id: string } & Task>(parentId ? `/api/tasks/${parentId}/subtasks` : `/api/tasks`, {
      method: 'POST',
      body: task,
      jwt: customJwt,
    });
  }

  async addSubtasks<Task extends BaseTask>(tasks: Partial<Task> | Partial<Task>[], parentId: string) {
    return this.request<Task>(`/api/tasks/${parentId}/subtasks`, {
      method: 'POST',
      body: tasks,
    });
  }

  // Storage API.

  async saveStorageXml(bucket: string, fileName: string, xml: string, isPublic = false) {
    return this.request<{
      success: boolean;
      stats: {
        modified: string;
        size: number;
      };
    }>(
      isPublic
        ? `/api/storage/data/${bucket}/public/${fileName.endsWith('.xml') ? fileName : `${fileName}.xml`}`
        : `/api/storage/data/${bucket}/${fileName.endsWith('.xml') ? fileName : `${fileName}.xml`}`,
      {
        method: 'POST',
        body: xml,
        xml: true,
      }
    );
  }

  async saveStoragePlainText(bucket: string, fileName: string, text: string, isPublic = false) {
    return this.request<{
      success: boolean;
      stats: {
        modified: string;
        size: number;
      };
    }>(
      isPublic
        ? `/api/storage/data/${bucket}/public/${fileName.endsWith('.txt') ? fileName : `${fileName}.txt`}`
        : `/api/storage/data/${bucket}/${fileName.endsWith('.txt') ? fileName : `${fileName}.txt`}`,
      {
        method: 'POST',
        body: text,
        plaintext: true,
      }
    );
  }

  async convertLinkingProperty(id: number) {
    return this.request<{
      link: ResourceLinkRow;
    }>(`/api/madoc/iiif/linking/${id}/convert`, {
      method: 'POST',
    });
  }

  async getStorageRaw(bucket: string, fileName: string, isPublic = false) {
    return this.request<Response>(
      isPublic ? `/api/storage/data/${bucket}/public/${fileName}` : `/api/storage/data/${bucket}/${fileName}`,
      {
        raw: true,
      }
    );
  }

  async getStorageXmlData<T = any>(bucket: string, fileName: string, isPublic = false) {
    return this.request<T>(
      isPublic
        ? `/api/storage/data/${bucket}/public/${fileName.endsWith('.xml') ? fileName : `${fileName}.xml`}`
        : `/api/storage/data/${bucket}/${fileName.endsWith('.xml') ? fileName : `${fileName}.xml`}`,
      {
        xml: true,
        returnText: true,
      }
    );
  }

  async deleteStorageItem(bucket: string, fileName: string, isPublic = false) {
    // deleteFile
    return this.request(
      isPublic ? `/api/storage/details/${bucket}/public/${fileName}` : `/api/storage/details/${bucket}/${fileName}`,
      {
        method: 'DELETE',
      }
    );
  }

  async saveStorageJson(bucket: string, fileName: string, json: any, isPublic = false) {
    return this.request<{
      success: boolean;
      stats: {
        modified: string;
        size: number;
      };
    }>(
      isPublic
        ? `/api/storage/data/${bucket}/public/${fileName.endsWith('.json') ? fileName : `${fileName}.json`}`
        : `/api/storage/data/${bucket}/${fileName.endsWith('.json') ? fileName : `${fileName}.json`}`,
      {
        method: 'POST',
        body: json,
      }
    );
  }

  async getStorageJsonDetails(bucket: string, fileName: string, isPublic = false) {
    return this.request<
      | {
          size: number;
          modified: string;
          public: true;
          public_url: string;
        }
      | {
          size: number;
          modified: string;
          public: false;
        }
    >(
      isPublic
        ? `/api/storage/details/${bucket}/public/${fileName.endsWith('.json') ? fileName : `${fileName}.json`}`
        : `/api/storage/details/${bucket}/${fileName.endsWith('.json') ? fileName : `${fileName}.json`}`
    );
  }

  async getStorageJsonData<T = any>(bucket: string, fileName: string, isPublic = false) {
    return this.request<T>(
      isPublic
        ? `/api/storage/data/${bucket}/public/${fileName.endsWith('.json') ? fileName : `${fileName}.json`}`
        : `/api/storage/data/${bucket}/${fileName.endsWith('.json') ? fileName : `${fileName}.json`}`
    );
  }

  async getSiteDetails(siteId: number) {
    return this.request<Site>(`/api/madoc/site/${siteId}/details`);
  }

  // Activity stream
  postToActivityStream(
    {
      primaryStream,
      secondaryStream,
      action,
    }: {
      primaryStream: string;
      secondaryStream?: string;
      action: 'create' | 'update' | 'delete' | 'move' | 'add' | 'remove';
    },
    request: ChangeDiscoveryActivityRequest,
    options?: ActivityOptions
  ) {
    const body = { ...request, options };

    if (secondaryStream) {
      return this.request(`/api/madoc/activity/${primaryStream}/stream/${secondaryStream}/action/${action}`, {
        method: 'POST',
        body,
      });
    }

    return this.request(`/api/madoc/activity/${primaryStream}/action/${action}`, {
      method: 'POST',
      body,
    });
  }

  postUniversalChangeToStreams(body: { id: number; type: 'collection' | 'manifest' | 'canvas'; summary?: string }) {
    return this.request(`/api/madoc/activity/all`, {
      method: 'POST',
      body,
    });
  }

  getActivityStream(options: { primaryStream: string; secondaryStream?: string }): Promise<ActivityOrderedCollection>;
  getActivityStream(options: {
    primaryStream: string;
    secondaryStream?: string;
    page: number;
  }): Promise<ActivityOrderedCollectionPage>;
  getActivityStream({
    primaryStream,
    secondaryStream,
    page,
  }: {
    primaryStream: string;
    secondaryStream?: string;
    page?: number;
  }) {
    if (typeof page !== 'undefined') {
      if (secondaryStream) {
        return this.request(`/api/madoc/activity/${primaryStream}/stream/${secondaryStream}/page/${page}`);
      }

      return this.request(`/api/madoc/activity/${primaryStream}/page/${page}`);
    }

    if (secondaryStream) {
      return this.request(`/api/madoc/activity/${primaryStream}/stream/${secondaryStream}/changes`);
    }

    return this.request(`/api/madoc/activity/${primaryStream}/changes`);
  }

  // Search API
  async searchQuery(query: SearchQuery, page = 1, madoc_id?: string) {
    return this.request<SearchResponse>(`${getSearchQueryEndpoint()}?${stringify({ page, madoc_id })}`, {
      method: 'POST',
      body: query,
    });
  }

  async getTypesenseStatus() {
    const basePath = getTypesenseProxyBasePath(this.getSiteSlug());
    return this.request<{
      available: boolean;
      collection: string;
      reason?: string;
    }>(`${basePath}/status`, {
      method: 'GET',
      publicRequest: !!this.getSiteSlug(),
    });
  }

  async typesenseSearch(params: Record<string, any>, { method = 'POST' }: { method?: 'GET' | 'POST' } = {}) {
    const basePath = getTypesenseProxyBasePath(this.getSiteSlug());
    if (method === 'GET') {
      return this.request(`${basePath}?${stringify(params || {})}`, {
        method: 'GET',
        publicRequest: !!this.getSiteSlug(),
      });
    }

    return this.request(`${basePath}`, {
      method: 'POST',
      body: params || {},
      publicRequest: !!this.getSiteSlug(),
    });
  }

  async typesenseMultiSearch(payload: { searches: Array<Record<string, any>>; [key: string]: any }) {
    const basePath = getTypesenseProxyBasePath(this.getSiteSlug());
    return this.request(`${basePath}/multi_search`, {
      method: 'POST',
      body: payload,
      publicRequest: !!this.getSiteSlug(),
    });
  }

  // can be used for both canvases and manifests
  async searchIngest(resource: SearchIngestRequest) {
    return this.request<SearchIndexTask>(`${getMadocSearchBasePath()}/iiif`, {
      method: 'POST',
      body: resource,
    });
  }

  async searchReIngest(resource: SearchIngestRequest) {
    return this.request<SearchIndexTask>(`${getMadocSearchBasePath()}/iiif/${resource.id}`, {
      method: 'PUT',
      body: resource,
    });
  }

  async fullSearchIndex() {
    return this.request<BaseTask>(`/api/madoc/iiif/reindex`, {
      method: 'POST',
    });
  }

  async indexCaptureModel(
    id: string,
    contentId: string,
    resource: CaptureModel | { [term: string]: Array<BaseField> | Array<Document> }
  ) {
    const modelPayload: {
      resource_id: string;
      content_id: string;
      resource: CaptureModel | { [term: string]: Array<BaseField> | Array<Document> };
    } = {
      resource_id: contentId,
      content_id: id,
      resource: resource,
    };

    return this.request<any>(`/api/search/model`, {
      method: 'POST',
      body: modelPayload,
    });
  }

  // Annotation styles
  async getAnnotationStyle(id: number) {
    return this.request<AnnotationStyles>(`/api/madoc/annotation-styles/${id}`);
  }

  async updateAnnotationStyle(style: AnnotationStyles) {
    await this.request(`/api/madoc/annotation-styles/${style.id}`, {
      method: 'PUT',
      body: style,
    });
  }

  async createAnnotationStyle(name: string, data: { theme: any }) {
    return await this.request<AnnotationStyles>(`/api/madoc/annotation-styles`, {
      method: 'POST',
      body: { name, data },
    });
  }

  async deleteAnnotationStyle(id: number) {
    return this.request<AnnotationStyles>(`/api/madoc/annotation-styles/${id}`, {
      method: 'DELETE',
    });
  }

  async listAnnotationStyles() {
    return this.request<{ styles: AnnotationStyles[] }>(`/api/madoc/annotation-styles`);
  }

  // Search index api
  async indexManifest(id: number) {
    try {
      return this.request<SearchIndexTask>(`/api/madoc/iiif/manifests/${id}/index`, {
        method: 'POST',
      });
    } catch {
      // no-op this will fail silently.
      return undefined;
    }
  }

  async getIndexedManifestById(madoc_id: string) {
    return this.request<SearchResponse>(`${getSearchQueryEndpoint()}?${stringify({ madoc_id })}`, {
      method: 'GET',
    });
  }

  async searchListIndexables() {
    return this.request(`${getMadocSearchBasePath()}/indexables`);
  }

  async searchGetIndexable(id: number) {
    return this.request(`${getMadocSearchBasePath()}/indexables/${id}`);
  }

  async searchListModels(query?: { iiif__madoc_id?: string }) {
    return this.request(`${getMadocSearchBasePath()}/model?${query ? stringify(query) : ''}`);
  }

  async searchGetModel(id: number) {
    return this.request(`${getMadocSearchBasePath()}/model/${id}`);
  }

  async searchListIIIF() {
    return this.request(`${getMadocSearchBasePath()}/iiif`);
  }

  async searchGetIIIF(id: string) {
    try {
      return this.request(`${getMadocSearchBasePath()}/iiif/${id}`, { allow404: true });
    } catch {
      console.log('caught error?');
      return undefined;
    }
  }

  async searchDeleteIIIF(id: string) {
    try {
      return this.request(`${getMadocSearchBasePath()}/iiif/${id}`, {
        method: 'DELETE',
      });
    } catch {
      return undefined;
    }
  }

  async searchListContexts() {
    return this.request(`${getMadocSearchBasePath()}/contexts`);
  }

  async searchGetContext(id: string) {
    return this.request(`${getMadocSearchBasePath()}/contexts/${id}`);
  }

  async indexRawSearchIndexable(indexable: SearchIndexable) {
    return this.request(`${getMadocSearchBasePath()}/indexables`, {
      method: 'POST',
      body: indexable,
    });
  }

  async indexCanvas(id: number) {
    try {
      await this.request<SearchIndexTask>(`/api/madoc/iiif/canvases/${id}/index`, {
        method: 'POST',
      });
    } catch {
      // no-op this will fail silently.
    }
  }

  async indexCollection(id: number) {
    try {
      await this.request<SearchIndexTask>(`/api/madoc/iiif/collections/${id}/index`, {
        method: 'POST',
      });
    } catch {
      // Search indexing is best effort for resource updates.
    }
  }

  async indexProject(id: number) {
    try {
      await this.request<SearchIndexTask>(`/api/madoc/projects/${id}/index`, {
        method: 'POST',
      });
    } catch {
      // Search indexing is best effort for resource updates.
    }
  }

  async getIndexedCanvasById(madoc_id: string) {
    return this.request<SearchResponse>(`${getSearchQueryEndpoint()}?${stringify({ madoc_id })}`, {
      method: 'GET',
    });
  }

  async batchIndexResources(
    resources: Array<{ id: number; type: string }>,
    config: { indexAllResources?: boolean; recursive?: boolean; resourceStack?: number[] } = {}
  ) {
    return this.request<BaseTask>(`/api/madoc/iiif/batch-index`, {
      method: 'POST',
      body: {
        resources,
        config,
      },
    });
  }

  // Public API.
  async getSiteCanvas(id: number, query?: import('../routes/site/site-canvas').SiteCanvasQuery) {
    return this.publicRequest<CanvasFull>(`/madoc/api/canvases/${id}`, query);
  }

  async getSiteCanvasSource(source: string) {
    return this.publicRequest<{ id: number }>(`/madoc/api/canvas-source`, {
      source_id: source,
    });
  }

  async getSiteCollection(id: number, query?: import('../routes/site/site-collection').SiteCollectionQuery) {
    return this.publicRequest<CollectionFull>(`/madoc/api/collections/${id}`, query);
  }

  async getSiteCollections(query?: import('../routes/site/site-collections').SiteCollectionQuery) {
    return this.publicRequest<CollectionListResponse>(`/madoc/api/collections`, query);
  }

  async getSiteManifest(id: number, query?: import('../routes/site/site-manifest').SiteManifestQuery) {
    return this.publicRequest<ManifestFull>(`/madoc/api/manifests/${id}`, query);
  }

  async getSiteManifestStructure(id: number) {
    return this.publicRequest<ItemStructureList>(`/madoc/api/manifests/${id}/structure`);
  }

  async getSiteManifests(query?: import('../routes/site/site-manifests').SiteManifestQuery) {
    return this.publicRequest<ManifestListResponse>(`/madoc/api/manifests`, query);
  }

  async getSitePage(path: string) {
    return this.publicRequest<any>(`/madoc/api/page/${path}`);
  }

  async getSiteProject(id: string | number) {
    return this.publicRequest<ProjectFull>(`/madoc/api/projects/${id}`);
  }

  async getSiteProjectRecent(id: string | number) {
    return this.publicRequest<{ tasks: CrowdsourcingTask[]; pagination: Pagination }>(
      `/madoc/api/projects/${id}/recent`
    );
  }

  async getSiteProjects(query?: import('../routes/site/site-projects').SiteProjectsQuery) {
    return this.publicRequest<ProjectList>(`/madoc/api/projects`, query);
  }

  async getSiteProjectCanvasModel(projectId: string | number, canvasId: number) {
    return this.publicRequest<{ model?: CaptureModel }>(`/madoc/api/projects/${projectId}/canvas-models/${canvasId}`);
  }

  async getSiteProjectManifestModel(projectId: string | number, manifestId: number) {
    return this.publicRequest<{ model?: CaptureModel }>(
      `/madoc/api/projects/${projectId}/manifest-models/${manifestId}`
    );
  }
  async getAllSiteProjectUpdates(id: string | number, page = 1) {
    return this.publicRequest<{ pagination: Pagination; updates: ProjectUpdate[] }>(
      `/madoc/api/projects/${id}/updates?page=${page}`
    );
  }

  async getAllSiteProjectMembers(id: string | number) {
    return this.publicRequest<{ members: ProjectMember[] }>(`/madoc/api/projects/${id}/members`);
  }

  async getSiteConfiguration(query?: import('../routes/site/site-configuration').SiteConfigurationQuery) {
    return this.publicRequest<ProjectConfiguration>(`/madoc/api/configuration`, query);
  }

  async getSiteModelConfiguration(
    query: import('../routes/site/site-model-configuration').SiteModelConfigurationQuery
  ) {
    return this.publicRequest<ConfigInjectionSettings>(`/madoc/api/configuration/model`, query);
  }

  async getSiteSearchFacetConfiguration(query?: { project_id?: number; collection_id?: number }) {
    return this.publicRequest<{ facets: FacetConfig[] }>(`/madoc/api/configuration/search-facets`, query);
  }

  async getCurrentSiteDetails() {
    return this.publicRequest<Site>(`/madoc/api/site`);
  }

  async getSiteMetadataConfiguration(query?: { project_id?: string; collection_id?: number }) {
    return this.publicRequest<{ metadata: FacetConfig[] }>(`/madoc/api/configuration/metadata`, query);
  }

  async getSiteCanvasPublishedModels(
    canvasId: number,
    query?: import('../routes/site/site-published-models').SitePublishedModelsQuery
  ) {
    return this.publicRequest<any>(`/madoc/api/canvases/${canvasId}/models`, query);
  }

  async getSiteSearchQuery(query: SearchQuery, page = 1, madoc_id?: string) {
    return this.publicRequest<SearchResponse>(
      `/madoc/api/search`,
      { page, madoc_id },
      {
        method: 'POST',
        body: query,
      }
    );
  }

  async getSiteProjectCanvasTasks(projectId: string | number, canvasId: number) {
    return this.publicRequest<{
      canvasTask?: CrowdsourcingCanvasTask;
      manifestTask?: CrowdsourcingManifestTask;
      userTasks?: CrowdsourcingTask[];
      canUserSubmit?: boolean;
      totalContributors?: number;
      maxContributors?: number;
      isManifestComplete?: boolean;
    }>(`/madoc/api/projects/${projectId}/canvas-tasks/${canvasId}`);
  }

  async getSiteProjectManifestTasks(projectId: string | number, manifestId: number) {
    return this.publicRequest<ProjectManifestTasks>(`/madoc/api/projects/${projectId}/manifest-tasks/${manifestId}`);
  }

  async getSiteProjectAssigneeTasks(projectId: string | number) {
    return this.publicRequest<{
      submissions: { stats: { user: any; submissions: number }[]; total: number };
      total: number;
    }>(`/madoc/api/projects/${projectId}/tasks/assignee-stats`);
  }

  async queryCustomTermConfiguration(id: string, query: string) {
    return this.publicRequest<{ completions: CompletionItem[] }>(
      `/madoc/api/term-proxy/${id}?q=${encodeURIComponent(query)}`
    );
  }

  async siteUserAutocomplete(q: string, roles?: string[]) {
    return this.publicRequest<{
      completions: Array<{
        uri: string;
        label: string;
        resource_class?: string;
      }>;
    }>(`/madoc/api/users/autocomplete?${stringify({ q, roles }, { arrayFormat: 'comma' })}`, {
      method: 'GET',
    });
  }

  async getProjectFieldsRaw(
    projectId: string | number,
    query: { entity?: string; status?: 'approved' | 'drafts' | 'all'; manifest_id?: number }
  ) {
    return this.request<
      Array<{
        model_id: string;
        key: string;
        doc_id: string;
        id: string;
        type: string;
        value: any;
        revision: string;
        revises: string;
        selector?: import('../frontend/shared/capture-models/types/selector-types').BaseSelector | null;
        document_selector?: import('../frontend/shared/capture-models/types/selector-types').BaseSelector | null;
        status?: string | null;
        target: CaptureModel['target'];
      }>
    >(`/api/madoc/projects/${projectId}/raw-model-fields?${stringify(query)}`);
  }

  async getUserDetails() {
    return this.publicRequest<UserDetails>(`/madoc/api/me`);
  }

  async getSettingsModel() {
    return this.request<{ model: CaptureModel }>(`/api/madoc/me/settings`);
  }

  async getTrainingVideoWatched() {
    return this.request<TrainingVideoWatchedResponse>(`/api/madoc/me/training-video`);
  }

  async markTrainingVideoWatched(projectId: number) {
    return this.request<TrainingVideoWatchedResponse>(`/api/madoc/me/training-video`, {
      method: 'POST',
      body: { projectId } as TrainingVideoWatchedRequest,
    });
  }

  async getSiteTerms(selected?: string) {
    return this.publicRequest<{ latest: SiteTerms; selected?: SiteTerms; list: Omit<SiteTerms, 'terms'>[] }>(
      selected ? `/madoc/api/terms?id=${selected}` : `/madoc/api/terms`
    );
  }

  async saveSettingsModel(model: UserInformationRequest) {
    return this.request(`/api/madoc/me/settings`, {
      method: 'POST',
      body: model,
    });
  }
}
