import React, { useEffect, useState } from 'react';

import { Form } from 'storybook/internal/components';
import { styled } from 'storybook/theming/emotion';

import type { A2uiComponent, CatalogComponent, CatalogProp } from '../catalog/model.ts';
import { COMMON_TYPES } from '../constants.ts';
import { Mono, Muted } from './styles.ts';

type FieldKind = 'text' | 'number' | 'boolean' | 'enum' | 'action' | 'json';

const REF_FIELDS: Record<string, FieldKind> = {
  [`${COMMON_TYPES}DynamicString`]: 'text',
  [`${COMMON_TYPES}DynamicNumber`]: 'number',
  [`${COMMON_TYPES}DynamicBoolean`]: 'boolean',
};

function fieldKind(prop: CatalogProp, value: unknown): FieldKind | undefined {
  const { mapping } = prop;
  if (mapping.kind === 'action') {
    return 'action';
  }
  if (mapping.kind === 'child-slot' || mapping.kind === 'dropped') {
    return undefined;
  }
  // A data binding or a function call in place of a literal can only be edited as JSON.
  if (value !== null && typeof value === 'object' && !Array.isArray(value) && mapping.kind === 'text-slot') {
    return 'json';
  }
  if (mapping.kind === 'text-slot') {
    return 'text';
  }
  const byRef = REF_FIELDS[String(mapping.schema.$ref)];
  if (byRef) {
    return value !== null && typeof value === 'object' ? 'json' : byRef;
  }
  return Array.isArray(mapping.schema.enum) ? 'enum' : 'json';
}

const Field = styled.label({
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  minWidth: 0,
});

const FieldHeader = styled.span({
  display: 'flex',
  alignItems: 'baseline',
  gap: 6,
});

const Required = styled.span(({ theme }) => ({ color: theme.color.negativeText }));

const CheckboxRow = styled.span({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minHeight: 32,
});

interface FieldProps {
  prop: CatalogProp;
  value: unknown;
  onChange: (value: unknown) => void;
}

function JsonField({ prop, value, onChange }: FieldProps) {
  const serialized = value === undefined ? '' : JSON.stringify(value, null, 2);
  const [draft, setDraft] = useState(serialized);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setDraft(serialized);
    setInvalid(false);
  }, [serialized]);

  return (
    <Form.Textarea
      size="100%"
      aria-label={prop.name}
      value={draft}
      valid={invalid ? 'error' : undefined}
      minRows={2}
      maxRows={12}
      spellCheck={false}
      style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }}
      onChange={(event) => {
        const text = event.currentTarget.value;
        setDraft(text);
        if (text.trim() === '') {
          setInvalid(prop.required);
          if (!prop.required) {
            onChange(undefined);
          }
          return;
        }
        try {
          onChange(JSON.parse(text));
          setInvalid(false);
        } catch {
          setInvalid(true);
        }
      }}
    />
  );
}

function Control({ prop, value, onChange }: FieldProps) {
  const kind = fieldKind(prop, value);
  const placeholder = prop.defaultValue === undefined ? undefined : `Default: ${prop.defaultValue}`;

  if (kind === 'text') {
    return (
      <Form.Input
        size="100%"
        aria-label={prop.name}
        value={typeof value === 'string' ? value : ''}
        placeholder={placeholder}
        onChange={(event) => {
          const text = event.currentTarget.value;
          onChange(text === '' && !prop.required ? undefined : text);
        }}
      />
    );
  }
  if (kind === 'number') {
    return (
      <Form.Input
        size="100%"
        type="number"
        aria-label={prop.name}
        value={typeof value === 'number' ? value : ''}
        placeholder={placeholder}
        onChange={(event) => {
          const text = event.currentTarget.value;
          onChange(text === '' ? (prop.required ? 0 : undefined) : Number(text));
        }}
      />
    );
  }
  if (kind === 'boolean') {
    return (
      <CheckboxRow>
        <input
          type="checkbox"
          aria-label={prop.name}
          checked={value === undefined ? prop.defaultValue === true : value === true}
          onChange={(event) => onChange(event.currentTarget.checked)}
        />
        <Muted>{value === undefined ? 'Using the default' : String(value)}</Muted>
      </CheckboxRow>
    );
  }
  if (kind === 'enum' && prop.mapping.kind === 'value') {
    const options = prop.mapping.schema.enum as (string | number)[];
    return (
      <Form.Select
        size="100%"
        aria-label={prop.name}
        value={value === undefined ? '' : String(options.indexOf(value as string | number))}
        onChange={(event) => {
          const index = event.currentTarget.value;
          onChange(index === '' ? undefined : options[Number(index)]);
        }}
      >
        {!prop.required && (
          <option value="">
            {prop.defaultValue === undefined ? 'Not set' : `Default (${prop.defaultValue})`}
          </option>
        )}
        {options.map((option, index) => (
          <option key={String(option)} value={index}>
            {String(option)}
          </option>
        ))}
      </Form.Select>
    );
  }
  if (kind === 'action') {
    const event = (value as { event?: { name?: string } } | undefined)?.event;
    return (
      <Form.Input
        size="100%"
        aria-label={prop.name}
        value={event?.name ?? ''}
        placeholder="Event name sent to the agent, for example create_report"
        onChange={(changeEvent) => {
          const name = changeEvent.currentTarget.value;
          onChange(name === '' ? undefined : { event: { name } });
        }}
      />
    );
  }
  return <JsonField prop={prop} value={value} onChange={onChange} />;
}

const Fields = styled.div({
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
});

interface InspectorProps {
  component: A2uiComponent;
  spec: CatalogComponent;
  onChange: (name: string, value: unknown) => void;
}

/** A form for the props of one component on the surface, generated from its catalog entry. */
export function Inspector({ component, spec, onChange }: InspectorProps) {
  const editable = spec.props.filter((prop) => fieldKind(prop, component[prop.name]));
  if (editable.length === 0) {
    return <Muted>This component has no editable props.</Muted>;
  }
  return (
    <Fields>
      {editable.map((prop) => (
        <Field key={`${component.id}:${prop.name}`}>
          <FieldHeader>
            <Mono>{prop.name}</Mono>
            {prop.required && <Required aria-label="required">*</Required>}
          </FieldHeader>
          <Control prop={prop} value={component[prop.name]} onChange={(value) => onChange(prop.name, value)} />
          {prop.description && <Muted>{prop.description}</Muted>}
        </Field>
      ))}
    </Fields>
  );
}
