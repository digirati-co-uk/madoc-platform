import { InternationalString } from '@iiif/presentation-3';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../shared/navigation/Button';
import { LocaleString } from '../../../shared/components/LocaleString';
import { useUser } from '../../../shared/hooks/use-site';
import { useGetRandomCanvas } from '../../hooks/use-get-random-canvas';
import { useProjectShadowConfiguration } from '../../hooks/use-project-shadow-configuration';
import { useRelativeLinks } from '../../hooks/use-relative-links';
import { useRouteContext } from '../../hooks/use-route-context';

export const GoToRandomCanvas: React.FC<{
  label?: InternationalString;
  navigateToModel?: boolean;
  $primary?: boolean;
  $large?: boolean;
}> = ({ $primary, $large, label, navigateToModel }) => {
  const { projectId } = useRouteContext();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const createLink = useRelativeLinks();
  const { showCaptureModelOnManifest } = useProjectShadowConfiguration();
  const [getRandomCanvas, getRandomCanvasStatus] = useGetRandomCanvas();
  const user = useUser();
  const [exhausted, setExhausted] = useState(false);

  if (!projectId || !user || showCaptureModelOnManifest) {
    return null;
  }

  return (
    <Button
      $primary={$primary}
      $large={$large}
      disabled={exhausted || getRandomCanvasStatus.isLoading}
      onClick={() => {
        void getRandomCanvas(undefined, {
          onSuccess: resp => {
            if (resp?.manifest && resp.canvas) {
              navigate(
                createLink({
                  manifestId: resp.manifest,
                  canvasId: resp.canvas.id,
                  subRoute: navigateToModel ? 'model' : undefined,
                })
              );
            } else {
              setExhausted(true);
            }
          },
        });
      }}
    >
      {getRandomCanvasStatus.isLoading ? (
        t('Finding canvas...')
      ) : getRandomCanvasStatus.isError ? (
        t('Could not find a canvas. Try again.')
      ) : exhausted ? (
        t('No available canvases')
      ) : label ? (
        <LocaleString>{label}</LocaleString>
      ) : (
        t('Go to random Canvas')
      )}
    </Button>
  );
};
