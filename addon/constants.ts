export const ADDON_ID = 'storybook/a2ui';
export const PANEL_ID = `${ADDON_ID}/panel`;
export const COMPOSER_STORY_ID = 'a2ui-composer--surface';
export const SURFACE_ID = 'composer';
export const ROOT_ID = 'root';

export const ROUTES = {
  bundle: '/a2ui/bundle.json',
  catalog: '/a2ui/catalog.json',
  surface: '/a2ui/surface',
} as const;

export const EVENTS = {
  previewReady: `${ADDON_ID}/preview-ready`,
  render: `${ADDON_ID}/render`,
  renderResult: `${ADDON_ID}/render-result`,
  action: `${ADDON_ID}/action`,
  generate: `${ADDON_ID}/generate`,
  generateProgress: `${ADDON_ID}/generate-progress`,
  generateResult: `${ADDON_ID}/generate-result`,
  externalSurface: `${ADDON_ID}/external-surface`,
  locatorKey: `${ADDON_ID}/locator-key`,
} as const;

export const COMMON_TYPES = 'common_types.json#/$defs/';
