/** @jest-environment node */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useCanvasUserTasks } from '../../../src/frontend/site/hooks/use-canvas-user-tasks';
import type { BaseTask } from '../../../src/gateway/tasks/base-task';
import type { ProjectConfiguration } from '../../../src/types/schemas/project-configuration';

let canvasTasks: BaseTask[];
let manifestTasks: BaseTask[];
let config: Partial<ProjectConfiguration>;

jest.mock('react-query', () => ({ useMutation: () => [jest.fn()] }));
jest.mock('../../../src/frontend/shared/hooks/use-api', () => ({
  useApi: () => ({
    getIsServer: () => false,
    getCurrentUser: () => ({ user: { id: 2 }, scope: ['models.contribute'] }),
  }),
}));
jest.mock('../../../src/frontend/site/features/SiteConfigurationContext', () => ({
  useSiteConfiguration: () => ({ project: config }),
}));
jest.mock('../../../src/frontend/site/hooks/use-invalidate-after-submission', () => ({
  useInvalidateAfterSubmission: () => jest.fn(),
}));
jest.mock('../../../src/frontend/site/hooks/use-manifest-user-tasks', () => ({
  useManifestUserTasks: () => ({ canContribute: true, canUserSubmit: true, userTasks: manifestTasks }),
}));
jest.mock('../../../src/frontend/site/hooks/use-project-canvas-tasks', () => ({
  useProjectCanvasTasks: () => ({ data: { canUserSubmit: true, userTasks: canvasTasks } }),
}));

function contribution(subject: 'manifest' | 'canvas', status: number): BaseTask {
  return {
    type: 'crowdsourcing-task',
    name: 'Contribution',
    subject: `urn:madoc:${subject}:1`,
    status,
    state: { revisionId: 'existing-revision' },
  };
}

function ContributionEditorAccess() {
  const { preventFurtherSubmission } = useCanvasUserTasks();
  return <span>{preventFurtherSubmission ? 'read-only' : 'editable'}</span>;
}

beforeEach(() => {
  config = { claimGranularity: 'manifest', modelPageOptions: { preventContributionAfterSubmission: true } };
  manifestTasks = [contribution('manifest', 1)];
  canvasTasks = [];
});

test('a manifest claim does not keep a submitted canvas editable', () => {
  canvasTasks = [contribution('canvas', 2)];

  expect(renderToStaticMarkup(<ContributionEditorAccess />)).toContain('read-only');
});

test('a submitted manifest task is not a submission for an untouched canvas', () => {
  manifestTasks = [contribution('manifest', 2)];

  expect(renderToStaticMarkup(<ContributionEditorAccess />)).toContain('editable');
});

test('a single-submission rule still allows changes requested on this canvas', () => {
  config.modelPageOptions!.preventMultipleUserSubmissionsPerResource = true;
  canvasTasks = [contribution('canvas', 4)];

  expect(renderToStaticMarkup(<ContributionEditorAccess />)).toContain('editable');
});

test('a rejected canvas is blocked when further submissions after rejection are disabled', () => {
  config.modelPageOptions!.preventContributionAfterRejection = true;
  canvasTasks = [contribution('canvas', -1)];

  expect(renderToStaticMarkup(<ContributionEditorAccess />)).toContain('read-only');
});

test('a voluntarily abandoned claim is not a rejected submission', () => {
  config.modelPageOptions!.preventContributionAfterRejection = true;
  canvasTasks = [{ ...contribution('canvas', -1), status_text: 'abandoned' }];

  expect(renderToStaticMarkup(<ContributionEditorAccess />)).toContain('editable');
});
