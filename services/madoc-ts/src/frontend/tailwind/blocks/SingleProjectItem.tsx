import React from 'react';
import { useTranslation } from 'react-i18next';
import { ProjectListItem } from '../../../types/schemas/project-list-item';
import { LocaleString } from '../../shared/components/LocaleString';
import { apiHooks } from '../../shared/hooks/use-api-query';
import { useRelativeLinks } from '../../site/hooks/use-relative-links';
import { Button } from '../../shared/navigation/Button';
import { Link } from 'react-router-dom';
import { InternationalString } from '@iiif/presentation-3';
import { HrefLink } from '../../shared/utility/href-link';

interface SingleProjectItemProps {
  project: { id: string };
  data: ProjectListItem;
  customButtonLabel?: InternationalString;
  radius?: string;
  background?: string;
}

function getThumbnail(image: string) {
  if (image.includes('/public/storage/')) {
    const parts = image.split('/');
    const filename = parts.pop();
    const file = (filename || '').split('.');
    file.pop(); // extension
    const path = parts.join('/');
    return `${path}/256/${file.join('.')}.jpg`;
  }

  return image;
}

export function SingleProjectItem({ data, project, customButtonLabel }: SingleProjectItemProps) {
  const { t } = useTranslation();
  const { label, summary, thumbnail, task_id, collection_id } = data || {};
  const { data: taskStats } = apiHooks.getTaskStats(() => (task_id ? [task_id] : undefined), {});
  const { data: collectionStats } = apiHooks.getCollectionStatistics(() =>
    collection_id ? [collection_id] : undefined
  );
  const createLink = useRelativeLinks();

  if (!data || !project) return null;

  return (
    <div className="flex flex-col gap-4 rounded-md border bg-white p-5 sm:flex-row sm:gap-10">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="break-words">
          <LocaleString as="h2" className="text-xl mb-0 mt-0">
            {label}
          </LocaleString>
          <LocaleString as="p" className="text-md mb-0 mt-0">
            {summary}
          </LocaleString>
        </div>
        <div className="mt-auto flex flex-col gap-3">
          {collectionStats && taskStats ? (
            <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="bg-slate-500 h-3 overflow-hidden rounded-full"
                style={{ width: `${(taskStats.total / collectionStats?.canvases) * 100}%` }}
              />
            </div>
          ) : (
            <div className="h-3 bg-slate-100" />
          )}
          <div>
            <Button
              $primary
              as={Link}
              to={createLink({ projectId: project.id })}
              className="max-w-full break-words !whitespace-normal"
            >
              {customButtonLabel ? <LocaleString>{customButtonLabel}</LocaleString> : t('Go to project')}
            </Button>
          </div>
        </div>
      </div>
      <div
        className={`${thumbnail ? 'flex aspect-video w-full' : 'hidden aspect-square h-32 sm:flex'} justify-center overflow-hidden rounded-xl sm:w-64 sm:max-w-[40%]`}
      >
        {thumbnail ? (
          <HrefLink className="w-full h-full" href={createLink({ projectId: project.id })}>
            <img
              className="object-cover w-full h-full hover:scale-110 transition-transform duration-1000"
              src={getThumbnail(thumbnail)}
              alt=""
            />
          </HrefLink>
        ) : null}
      </div>
    </div>
  );
}
