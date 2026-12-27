import { createAngelicaApi } from './api.js';
import { AngelicaApp } from './app.js';
import { registerBuiltInPages } from './pages.js';
import { angelicaClientRegistry, registerPage } from './registry.js';
import { createAngelicaSessionHeaderActions } from './session-actions.js';
import { AngelicaSettingsSection } from './settings-section.js';
import { ANGELICA_CLIENT_CSS } from './styles.js';
import { ANGELICA_TOOL_NAMES, AngelicaToolRow } from './tool-view.js';
import {
  configureHealthCoachSessionStatus,
  configureHealthCoachSessions,
  configureHealthCoachWorkspaces,
  configureHealthCoachUiWorkspace,
  type HealthCoachSessionStatusStore,
  type HealthCoachSessions,
  type HealthCoachUiWorkspace,
  type HealthCoachWorkspaces,
} from './health-coach.js';

export {
  angelicaClientRegistry,
  registerPage,
  registerVisualization,
  registerWidget,
  listPages,
  selectVisualization,
  listWidgets,
} from './registry.js';

const PANEL_ID = 'angelica';
const PANEL_ORDER = 30;
const SESSION_ACTIONS_ID = 'angelica-session-actions';
const SESSION_ACTIONS_ORDER = 20;
const SETTINGS_SECTION_ID = 'angelica';
const SETTINGS_SECTION_ORDER = 40;
const STYLE_ID = 'dsh-angelica-client-styles';

const api = createAngelicaApi();

function ensureStyles(): () => void {
  if (typeof document === 'undefined') return () => {};
  const existing = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (existing) {
    existing.textContent = ANGELICA_CLIENT_CSS;
    return () => {};
  }
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = ANGELICA_CLIENT_CSS;
  document.head.appendChild(style);
  return () => {
    if (style.parentNode) style.parentNode.removeChild(style);
  };
}

function AngelicaIcon({ size }: { size?: number }) {
  const dimension = size ?? 18;
  return (
    <svg
      data-dsh-panel-entry={PANEL_ID}
      width={dimension}
      height={dimension}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 21s-7-4.35-7-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 16.65 12 21 12 21Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M8.5 12h7M12 8.5v7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function AngelicaPage() {
  return <AngelicaApp registry={angelicaClientRegistry} api={api} />;
}

interface ClientSlots {
  inject(name: string, callback: () => (() => void) | void): (() => void) | void;
  register(spec: Record<string, unknown>, component: unknown): () => void;
}

interface ClientLayout {
  selectPanel(id: string | null): void;
}

interface ClientContext {
  slots: ClientSlots;
  sessions: HealthCoachSessions;
  workspaces: HealthCoachWorkspaces;
  uiSession?: { sessionStatus?: HealthCoachSessionStatusStore };
  uiWorkspace: HealthCoachUiWorkspace;
  layout: ClientLayout;
  effect?(callback: () => void | (() => void)): void;
}

function activate(ctx: ClientContext): () => void {
  configureHealthCoachSessions(ctx.sessions);
  configureHealthCoachWorkspaces(ctx.workspaces);
  configureHealthCoachUiWorkspace(ctx.uiWorkspace);
  configureHealthCoachSessionStatus(ctx.uiSession?.sessionStatus);
  const disposers: Array<() => void> = [];
  const track = (value: (() => void) | void): void => {
    if (typeof value === 'function') disposers.push(value);
  };
  const cleanup = (): void => {
    for (const dispose of disposers.splice(0).reverse()) {
      try {
        dispose();
      } catch {
        // the slot or page may already have been disposed
      }
    }
  };

  try {
    track(ensureStyles());
    for (const dispose of registerBuiltInPages(registerPage)) track(dispose);
    track(
      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register(
          {
            name: 'sidebar.panellist',
            id: PANEL_ID,
            order: PANEL_ORDER,
            label: () => 'Angelica',
          },
          AngelicaIcon,
        ),
      ),
    );
    track(
      ctx.slots.inject('main', () =>
        ctx.slots.register(
          {
            name: 'main',
            key: PANEL_ID,
          },
          AngelicaPage,
        ),
      ),
    );
    const SessionHeaderActions = createAngelicaSessionHeaderActions(api, () => {
      ctx.layout.selectPanel(PANEL_ID);
    });
    track(
      ctx.slots.inject('conversation.session.header.utilities', () =>
        ctx.slots.register(
          {
            name: 'conversation.session.header.utilities',
            id: SESSION_ACTIONS_ID,
            order: SESSION_ACTIONS_ORDER,
          },
          SessionHeaderActions,
        ),
      ),
    );
    for (const toolName of ANGELICA_TOOL_NAMES) {
      track(
        ctx.slots.inject('tool.call.toolview', () =>
          ctx.slots.register(
            {
              name: 'tool.call.toolview',
              key: toolName,
            },
            AngelicaToolRow,
          ),
        ),
      );
    }
    track(
      ctx.slots.inject('settings.section', () =>
        ctx.slots.register(
          {
            name: 'settings.section',
            id: SETTINGS_SECTION_ID,
            order: SETTINGS_SECTION_ORDER,
            label: () => 'Angelica',
            inject: () => ({ api }),
          },
          AngelicaSettingsSection,
        ),
      ),
    );
  } catch (error) {
    cleanup();
    throw error;
  }

  return cleanup;
}

export const inject = [
  'slots',
  'sessions',
  'workspaces',
  'uiSession',
  'uiWorkspace',
  'layout',
];

export function apply(ctx: ClientContext): void {
  if (typeof ctx.effect === 'function') {
    ctx.effect(() => activate(ctx));
  } else {
    activate(ctx);
  }
}
