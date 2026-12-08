import { ProjectListItem } from '../../../types/schemas/project-list-item';
import { ProjectStatus } from '../atoms/ProjectStatus';
import { useBase64 } from '../hooks/use-base64';
import { useProjectTemplate } from '../hooks/use-project-template';
import { useSite } from '../hooks/use-site';
import { Button, ButtonRow } from '../navigation/Button';
import { HrefLink } from '../utility/href-link';
import { LocaleString } from './LocaleString';

interface ProjectBannerProps {
  project: ProjectListItem;
  admin?: boolean;
  status?: boolean;
}

export function ProjectBanner({ project, admin, status }: ProjectBannerProps) {
  const site = useSite();
  const { encode } = useBase64();
  const template = useProjectTemplate(project.template || 'custom');

  return (
    <div className="mb-6 flex rounded-[5px] border border-[#c9c9c9] bg-white px-6 py-4 shadow-[0_1px_3px_rgb(0_0_0/10%)]">
      <div className="mr-4 min-w-0 flex-1">
        <div className="flex">
          {template && template.metadata.thumbnail ? (
            <div className="mb-2 text-center">
              <img
                className="w-[50px]"
                alt={template.metadata.label}
                src={`data:image/svg+xml;base64,${encode(template.metadata.thumbnail)}`}
              />
            </div>
          ) : null}
          <div className="min-w-0 flex-1">
            <LocaleString className="mb-[0.2em] block text-[1.4em] font-bold">{project.label}</LocaleString>
            <LocaleString className="block text-[0.85em] text-[#999]">{project.summary}</LocaleString>
            {template ? (
              <LocaleString className="block text-[0.85em] text-[#999]">{template.metadata.label}</LocaleString>
            ) : null}
          </div>
        </div>
        {status ? <ProjectStatus status={project.status} template={project.template} /> : null}
        <ButtonRow>
          <Button $primary as={HrefLink} href={`/projects/${admin ? project.id : project.slug}`}>
            Go to project
          </Button>
        </ButtonRow>
      </div>
      {admin ? (
        <div className="p-4 [&_a]:mb-[0.5em] [&_a]:block [&_a]:text-[0.8em] [&_a]:text-[#5a78e8]">
          <div>
            <HrefLink href={`/projects/${project.id}/content`}>Add content to project</HrefLink>
          </div>
          <div>
            <a href={`/s/${site.slug}/projects/${project.slug}`}>See project on site</a>
          </div>
          <div>
            <HrefLink href={`/projects/${project.id}/settings/contributions`}>Edit project settings</HrefLink>
          </div>
        </div>
      ) : null}
    </div>
  );
}
