import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { generateId } from '../../helpers/generate-id';
import { isEntityList } from '../../helpers/is-entity';
import { Revisions } from '../../editor/stores/revisions';
import { useModelTranslation } from '../../hooks/use-model-translation';
import { isEntityEmpty } from '../../utility/is-entity-empty';
import { isEmptyFieldList } from '../../utility/is-field-list-empty';
import { DeleteForeverIcon } from '../../../icons/DeleteForeverIcon';
import { CaptureModel } from '../../types/capture-model';
import { BaseField } from '../../types/field-types';
import { ProfileProvider, useSlotContext } from '../components/EditorSlots';
import { useCurrentEntity } from './use-current-entity';
import { useTwoLevelInlineMode } from './use-two-level-inline-mode';

const addNewInstanceClasses =
  'h-[2em] cursor-pointer rounded-[1.25em] border-2 border-transparent bg-[#e8edff] px-[1em] text-[0.9em] leading-[calc(2em-4px)] text-black/60 hover:border-[#4265e9] focus:border-[#4265e9] focus:outline-none';
const emptyAddInstanceClasses =
  'min-h-11 w-full cursor-pointer rounded-lg border-[1.5px] border-dashed border-[#cfd7ec] bg-[#f8faff] px-[0.8em] py-[0.5em] text-center text-[0.92em] font-medium text-[#49526c] hover:border-[#98a7d9] hover:bg-[#f2f6ff] focus:border-[#98a7d9] focus:bg-[#f2f6ff] focus:outline-none focus:ring-2 focus:ring-[#4265e9]/15';

interface CompactInlineEntityListProps {
  property: string;
  documents: Array<CaptureModel['document']>;
  path: [string, string, boolean?][];
  profile?: string;
}

function CompactInlineEntityList({ property, documents, path, profile }: CompactInlineEntityListProps) {
  const Slots = useSlotContext();
  const { configuration } = Slots;
  const { t } = useTranslation();
  const { t: tModel } = useModelTranslation();
  const { createNewEntityInstance, removeInstance } = Revisions.useStoreActions(a => ({
    createNewEntityInstance: a.createNewEntityInstance,
    removeInstance: a.removeInstance,
  }));
  const firstEntity = documents[0];
  const [hiddenEntityId, setHiddenEntityId] = useState<string | undefined>(() =>
    firstEntity?.allowMultiple && documents.length === 1 && !firstEntity.selector?.state && isEntityEmpty(firstEntity)
      ? firstEntity.id
      : undefined
  );
  const entityPath = useMemo(() => path.map(([term, id]): [string, string] => [term, id]), [path]);

  if (!firstEntity) {
    return null;
  }

  const { allowMultiple, maxMultiple } = firstEntity;
  const hasHiddenPlaceholder = documents.length === 1 && firstEntity.id === hiddenEntityId;
  const visibleDocuments = hasHiddenPlaceholder ? [] : documents;
  const canCreateAnother =
    configuration.allowEditing && allowMultiple ? (maxMultiple ? maxMultiple > documents.length : true) : false;
  const canAdd = hasHiddenPlaceholder || canCreateAnother;
  const canRemove = configuration.allowEditing && !!allowMultiple;
  const entityLabel = firstEntity.label || 'Item';

  const onRemove = (id: string) => {
    if (!window.confirm(t('Remove {{label}}?', { label: tModel(entityLabel) }))) {
      return;
    }

    try {
      const replacementEntityId = documents.length === 1 ? generateId() : undefined;
      removeInstance({ path: [...entityPath, [property, id]], replacementEntityId });
      setHiddenEntityId(replacementEntityId);
    } catch (error) {
      console.error(error);
    }
  };

  const onAdd = () => {
    if (!configuration.allowEditing) {
      return;
    }

    if (hasHiddenPlaceholder) {
      setHiddenEntityId(undefined);
      return;
    }

    if (canCreateAnother) {
      createNewEntityInstance({ property, path: entityPath });
    }
  };

  return (
    <>
      {visibleDocuments.length
        ? visibleDocuments.map(doc => (
            <ProfileProvider key={doc.id} profile={doc.profile || profile}>
              <Slots.InlineEntity
                entity={doc}
                property={property}
                path={path}
                inlineMode="two-level"
                canRemove={canRemove}
                onRemove={() => onRemove(doc.id)}
                chooseEntity={() => undefined}
              />
            </ProfileProvider>
          ))
        : null}
      {canAdd ? (
        <div className="mb-[1em]">
          {visibleDocuments.length ? (
            <button className={addNewInstanceClasses} type="button" onClick={onAdd}>
              {t('Add another {{label}}', { label: tModel(entityLabel) })}
            </button>
          ) : (
            <button className={emptyAddInstanceClasses} type="button" onClick={onAdd}>
              {t('+ Add {{label}}', { label: tModel(entityLabel) })}
            </button>
          )}
        </div>
      ) : null}
    </>
  );
}

interface CompactInlineFieldListProps {
  property: string;
  fields: Array<BaseField>;
  path: [string, string, boolean?][];
  profile?: string;
}

function CompactInlineFieldList({ property, fields, path, profile }: CompactInlineFieldListProps) {
  const Slots = useSlotContext();
  const { configuration } = Slots;
  const { t } = useTranslation();
  const { t: tModel } = useModelTranslation();
  const { createNewFieldInstance, removeInstance } = Revisions.useStoreActions(a => ({
    createNewFieldInstance: a.createNewFieldInstance,
    removeInstance: a.removeInstance,
  }));
  const firstField = fields[0];
  const allowMultiple = !!firstField?.allowMultiple;
  const maxMultiple = firstField?.maxMultiple;
  const [hiddenFieldIds, setHiddenFieldIds] = useState<string[]>(() => {
    if (allowMultiple && fields.length === 1 && isEmptyFieldList(fields)) {
      return [fields[0].id];
    }
    return [];
  });

  const visibleFields = useMemo(
    () => fields.filter(field => hiddenFieldIds.indexOf(field.id) === -1),
    [fields, hiddenFieldIds]
  );
  const restorableIds = useMemo(
    () => hiddenFieldIds.filter(id => fields.some(field => field.id === id)),
    [fields, hiddenFieldIds]
  );
  const fieldPath = useMemo(() => path.map(([term, id]): [string, string] => [term, id]), [path]);
  const canCreateAnother =
    configuration.allowEditing && allowMultiple ? (maxMultiple ? maxMultiple > fields.length : true) : false;
  const canAdd = restorableIds.length > 0 || canCreateAnother;
  const canRemove = configuration.allowEditing && allowMultiple;
  const fieldLabel = firstField?.label || 'Item';

  if (!firstField) {
    return null;
  }

  const onRemove = (id: string) => {
    if (!window.confirm(t('Remove {{label}}?', { label: tModel(fieldLabel) }))) {
      return;
    }

    if (visibleFields.length <= 1) {
      setHiddenFieldIds(ids => (ids.indexOf(id) === -1 ? [...ids, id] : ids));
      return;
    }

    try {
      removeInstance({ path: [...fieldPath, [property, id]] });
    } catch (error) {
      console.error(error);
    }
  };

  const onAdd = () => {
    if (!configuration.allowEditing) {
      return;
    }

    if (restorableIds.length) {
      const [firstIdToRestore] = restorableIds;
      setHiddenFieldIds(ids => ids.filter(id => id !== firstIdToRestore));
      return;
    }

    if (canCreateAnother) {
      createNewFieldInstance({ property, path: fieldPath });
    }
  };

  return (
    <>
      {visibleFields.length
        ? visibleFields.map(field => (
            <ProfileProvider key={field.revises || field.id} profile={field.profile || profile}>
              <div className="relative pt-[0.2em]">
                {canRemove ? (
                  <button
                    className="absolute right-0 top-0 z-[3] inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-[#d2d9eb] bg-white text-[#7c4350] hover:border-[#cc8a97] hover:bg-[#fff2f4] hover:text-[#963445] focus:border-[#cc8a97] focus:bg-[#fff2f4] focus:text-[#963445] focus:outline-none focus:ring-2 focus:ring-[#4265e9]/20 [&>svg]:size-[1em]"
                    type="button"
                    aria-label={t('Remove {{label}}', { label: tModel(field.label || fieldLabel) })}
                    onClick={event => {
                      event.stopPropagation();
                      onRemove(field.id);
                    }}
                  >
                    <DeleteForeverIcon />
                  </button>
                ) : null}
                <Slots.FieldInstance
                  field={field}
                  property={property}
                  path={fieldPath}
                  hideHeader={visibleFields.length > 1}
                />
              </div>
            </ProfileProvider>
          ))
        : null}
      {canAdd ? (
        <div className="mb-[1em]">
          {visibleFields.length ? (
            <button className={addNewInstanceClasses} type="button" onClick={onAdd}>
              {t('Add another {{label}}', { label: tModel(fieldLabel) })}
            </button>
          ) : (
            <button className={emptyAddInstanceClasses} type="button" onClick={onAdd}>
              {t('+ Add {{label}}', { label: tModel(fieldLabel) })}
            </button>
          )}
        </div>
      ) : null}
    </>
  );
}

export function useInlineProperties(
  property: string,
  { canInlineField, disableRemoving }: { canInlineField?: boolean; disableRemoving?: boolean } = {}
) {
  const Slots = useSlotContext();
  const twoLevelInlineMode = useTwoLevelInlineMode();
  const [entity, { setSelectedField, setFocusedField, path }] = useCurrentEntity();
  const propertyList = useMemo(() => {
    const instance: any[] = entity.properties[property] || [];

    const duplicates = instance.filter(i => i.revises).map(i => i.revises);

    return instance.filter(i => duplicates.indexOf(i.id) === -1);
  }, [entity.properties, property]);
  const canRemove = Boolean(
    propertyList[0] && !disableRemoving && propertyList[0].allowMultiple && propertyList.length > 1
  );
  const type = isEntityList(propertyList) ? 'entity' : 'field';

  const renderEntityList = () => {
    const documents = propertyList as Array<CaptureModel['document']>;

    if (twoLevelInlineMode) {
      return <CompactInlineEntityList property={property} documents={documents} path={path} profile={entity.profile} />;
    }

    return documents.map((doc, n) => (
      <ProfileProvider key={n} profile={doc.profile || entity.profile}>
        <Slots.InlineEntity
          entity={doc}
          property={property}
          path={path as any}
          inlineMode={twoLevelInlineMode ? 'two-level' : 'default'}
          canRemove={canRemove}
          onRemove={() => {
            // @todo remove instance from list.
          }}
          chooseEntity={() => {
            if (!twoLevelInlineMode) {
              setSelectedField({ property: property, id: doc.id });
            }
          }}
        />
      </ProfileProvider>
    ));
  };

  const renderFieldList = () => {
    const fields = propertyList as Array<BaseField>;

    return fields.map((field, n) => (
      <ProfileProvider key={n} profile={field.profile || entity.profile}>
        <Slots.InlineField
          path={path as any}
          field={field}
          property={property}
          canRemove={canRemove}
          onRemove={() => {
            // @todo remove instance from list.
          }}
          chooseField={() => {
            setFocusedField({ property: property, id: field.id });
          }}
          readonly={true}
        />
      </ProfileProvider>
    ));
  };

  const renderInlineFields = () => {
    const fields = propertyList as Array<BaseField>;

    if (twoLevelInlineMode) {
      return <CompactInlineFieldList property={property} fields={fields} path={path} profile={entity.profile} />;
    }

    if (!Slots.configuration.allowEditing) {
      return fields.map((field, n) => (
        <ProfileProvider key={n} profile={field.profile || entity.profile}>
          <Slots.InlineField path={path as any} field={field} property={property} canRemove={false} readonly={true} />
        </ProfileProvider>
      ));
    }

    return fields.map((field, idx) => (
      <ProfileProvider key={idx} profile={field.profile || entity.profile}>
        <Slots.FieldInstance field={field} property={property} path={path as any} hideHeader={fields.length > 1} />
      </ProfileProvider>
    ));
  };

  const render =
    type === 'entity' ? renderEntityList : canInlineField || twoLevelInlineMode ? renderInlineFields : renderFieldList;

  return [
    render,
    {
      type,
      propertyList,
      showTitle: type !== 'field' || propertyList.length > 1 || !Slots.configuration.allowEditing,
      isEmpty: propertyList.length === 0,
      renderEntityList,
      renderFieldList,
      renderInlineFields,
    },
  ] as const;
}
