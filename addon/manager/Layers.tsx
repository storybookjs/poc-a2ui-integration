import React from 'react';

import { ArrowDownIcon, ArrowUpIcon, TrashIcon } from '@storybook/icons';
import { Button } from 'storybook/internal/components';
import { styled } from 'storybook/theming/emotion';

import type { A2uiComponent } from '../catalog/model.ts';
import type { Layer } from '../surface/state.ts';

const SUMMARY_PROPS = ['children', 'title', 'label', 'name', 'caption'];

function summary(component: A2uiComponent): string {
  const text = SUMMARY_PROPS.map((name) => component[name]).find(
    (value): value is string => typeof value === 'string' && value !== ''
  );
  return text ?? component.id;
}

const List = styled.ul({
  listStyle: 'none',
  margin: 0,
  padding: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
});

const Item = styled.li<{ selected: boolean; depth: number }>(({ theme, selected, depth }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 4,
  minWidth: 0,
  paddingLeft: depth * 16,
  borderRadius: theme.appBorderRadius,
  background: selected ? theme.background.hoverable : 'transparent',
  '&:hover': { background: theme.background.hoverable },
}));

const Select = styled.button(({ theme }) => ({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  alignItems: 'baseline',
  gap: 8,
  height: 32,
  padding: '0 8px',
  border: 0,
  borderRadius: theme.appBorderRadius,
  background: 'transparent',
  color: 'inherit',
  font: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  '&:focus-visible': { outline: `2px solid ${theme.color.secondary}`, outlineOffset: -2 },
}));

const Name = styled.span<{ selected: boolean }>(({ theme, selected }) => ({
  fontWeight: theme.typography.weight.bold,
  color: selected ? theme.color.secondary : theme.color.defaultText,
  whiteSpace: 'nowrap',
}));

const Summary = styled.span(({ theme }) => ({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  color: theme.textMutedColor,
  fontSize: theme.typography.size.s1,
}));

interface LayersProps {
  layers: Layer[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
  onMove: (id: string, delta: -1 | 1) => void;
  onRemove: (id: string) => void;
}

/** The components on the surface as an indented outline, with the controls to reorder and remove them. */
export function Layers({ layers, selectedId, onSelect, onMove, onRemove }: LayersProps) {
  return (
    <List aria-label="Components on the surface">
      {layers.map(({ component, depth, index, siblings, parentId }) => {
        const selected = component.id === selectedId;
        const label = `${component.component} ${summary(component)}`;
        return (
          <Item key={component.id} selected={selected} depth={depth}>
            <Select type="button" aria-current={selected} onClick={() => onSelect(component.id)}>
              <Name selected={selected}>{component.component}</Name>
              <Summary>{summary(component)}</Summary>
            </Select>
            {parentId !== undefined && (
              <>
                <Button
                  variant="ghost"
                  size="small"
                  padding="small"
                  ariaLabel={`Move ${label} up`}
                  disabled={index === 0}
                  onClick={() => onMove(component.id, -1)}
                >
                  <ArrowUpIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="small"
                  padding="small"
                  ariaLabel={`Move ${label} down`}
                  disabled={index === siblings - 1}
                  onClick={() => onMove(component.id, 1)}
                >
                  <ArrowDownIcon />
                </Button>
              </>
            )}
            <Button
              variant="ghost"
              size="small"
              padding="small"
              ariaLabel={`Remove ${label}`}
              onClick={() => onRemove(component.id)}
            >
              <TrashIcon />
            </Button>
          </Item>
        );
      })}
    </List>
  );
}
