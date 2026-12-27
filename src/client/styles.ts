export const ANGELICA_CLIENT_CSS = `
.angelica-root {
  --ag-bg: #f4f4f7;
  --ag-card: #ffffff;
  --ag-label: #1d1d1f;
  --ag-label-2: #6e6e73;
  --ag-label-3: #9a9aa2;
  --ag-separator: #e8e8ed;
  --ag-accent: #5a76a6;
  --ag-accent-strong: #4f6b99;
  --ag-accent-soft: #eaeef5;
  --ag-success: #7fb08d;
  --ag-success-soft: #e7f0e9;
  --ag-fill: #f0f0f4;
  --ag-segment-bg: #e9e9ef;
  --ag-topbar-bg: rgba(244, 244, 247, 0.82);
  --ag-tooltip-bg: rgba(29, 29, 31, 0.94);
  --ag-tooltip-ink: #ffffff;
  --ag-warn: #8e7048;
  --ag-warn-soft: #f4eee4;
  --ag-error: #a95454;
  --ag-error-soft: #f6e8e8;
  --ag-card-shadow: 0 1px 2px rgba(29, 29, 31, 0.04), 0 10px 28px rgba(29, 29, 31, 0.055);
  --ag-focus: 0 0 0 3px rgba(90, 118, 166, 0.24);
  box-sizing: border-box;
  position: relative;
  display: flex;
  flex-direction: row;
  height: 100%;
  min-height: 320px;
  color: var(--ag-label);
  background: var(--ag-bg);
  color-scheme: light;
  font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'SF Pro Display', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}

.angelica-root *,
.angelica-root *::before,
.angelica-root *::after {
  box-sizing: border-box;
}

.angelica-root button,
.angelica-root input,
.angelica-root select {
  font-family: inherit;
}

.angelica-scroll {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  background: var(--ag-bg);
  scrollbar-width: thin;
  scrollbar-color: var(--ag-separator) transparent;
}

.angelica-scroll::-webkit-scrollbar {
  width: 10px;
}

.angelica-scroll::-webkit-scrollbar-thumb {
  border: 3px solid var(--ag-bg);
  border-radius: 999px;
  background: var(--ag-separator);
}

.angelica-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.angelica-topbar {
  position: sticky;
  top: 0;
  z-index: 6;
  border-bottom: 0.5px solid transparent;
  background: var(--ag-topbar-bg);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  backdrop-filter: blur(20px) saturate(1.4);
  transition: border-color 0.25s ease, background 0.25s ease;
}

.angelica-topbar.is-compact {
  border-bottom-color: var(--ag-separator);
}

.angelica-topbar-inner {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  padding: 22px clamp(18px, 3vw, 32px) 12px;
  transition: padding 0.25s ease;
}

.angelica-topbar.is-compact .angelica-topbar-inner {
  padding-top: 10px;
  padding-bottom: 9px;
}

.angelica-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px 24px;
  flex-wrap: wrap;
}

.angelica-title-block {
  min-width: 0;
}

.angelica-brand-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.angelica-header h1 {
  margin: 0;
  color: var(--ag-label);
  font-size: 30px;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.035em;
  transition: font-size 0.25s ease, letter-spacing 0.25s ease;
}

.angelica-topbar.is-compact .angelica-header h1 {
  font-size: 21px;
  letter-spacing: -0.02em;
}

.angelica-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 10.5px;
  font-weight: 650;
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.angelica-subtitle {
  max-height: 24px;
  margin: 5px 0 0;
  overflow: hidden;
  color: var(--ag-label-2);
  font-size: 13px;
  opacity: 1;
  transition: max-height 0.25s ease, margin-top 0.25s ease, opacity 0.2s ease;
}

.angelica-topbar.is-compact .angelica-subtitle {
  max-height: 0;
  margin-top: 0;
  opacity: 0;
}

.angelica-connection {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  min-height: 30px;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--ag-card);
  color: var(--ag-label-2);
  font-size: 12px;
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.04);
}

.angelica-dot {
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--ag-label-3);
}

.angelica-connection[data-state="ok"] .angelica-dot {
  background: var(--ag-success);
}

.angelica-connection[data-state="loading"] .angelica-dot {
  background: var(--ag-warn);
}

.angelica-connection[data-state="error"] .angelica-dot {
  background: var(--ag-error);
}

.angelica-connection[data-state="error"] {
  color: var(--ag-error);
}

.angelica-connection-text {
  min-width: 0;
  max-width: 54ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.angelica-retry {
  flex: 0 0 auto;
  appearance: none;
  padding: 3px 5px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--ag-accent);
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
}

.angelica-retry:hover {
  background: var(--ag-accent-soft);
}

.angelica-tabs {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  max-width: 100%;
  margin-top: 14px;
  padding: 3px;
  overflow-x: auto;
  border-radius: 12px;
  background: var(--ag-segment-bg);
  scrollbar-width: none;
}

.angelica-tabs::-webkit-scrollbar {
  display: none;
}

.angelica-topbar.is-compact .angelica-tabs {
  margin-top: 8px;
}

.angelica-tab {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  margin: 0;
  padding: 7px 13px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--ag-label-2);
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}

.angelica-tab:hover {
  color: var(--ag-label);
}

.angelica-tab.is-active {
  background: var(--ag-card);
  color: var(--ag-label);
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.08);
}

.angelica-tab-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: currentColor;
}

.angelica-content {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  padding: 24px clamp(18px, 3vw, 32px) 48px;
}

.angelica-page {
  min-width: 0;
  /* Keep page-level animation free of transforms: a transformed ancestor turns
     position: fixed modals into page-relative overlays and can push them offscreen. */
  animation: ag-fade-in 0.2s ease-out both;
}

.angelica-card {
  display: flex;
  min-height: 300px;
  border-radius: 20px;
  background: var(--ag-card);
  box-shadow: var(--ag-card-shadow);
}

.angelica-empty {
  max-width: 560px;
  margin: auto;
  padding: 48px 24px;
  text-align: center;
}

.angelica-empty-mark {
  position: relative;
  width: 46px;
  height: 46px;
  margin: 0 auto 15px;
  border-radius: 15px;
  background: var(--ag-accent-soft);
}

.angelica-empty-mark::before,
.angelica-empty-mark::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  border-radius: 2px;
  background: var(--ag-accent);
  transform: translate(-50%, -50%);
}

.angelica-empty-mark::before {
  width: 19px;
  height: 2px;
}

.angelica-empty-mark::after {
  width: 2px;
  height: 19px;
}

.angelica-empty h2 {
  margin: 0 0 8px;
  color: var(--ag-label);
  font-size: 18px;
  font-weight: 650;
  letter-spacing: -0.015em;
}

.angelica-empty-body {
  color: var(--ag-label-2);
  font-size: 13.5px;
  line-height: 1.65;
}

.angelica-empty-body p {
  margin: 0;
}

.ag-overview {
  min-width: 0;
}

.ag-modules {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
}

.ag-module {
  position: relative;
  min-width: 0;
  padding: 22px 24px 24px;
  border-radius: 20px;
  background: var(--ag-card);
  box-shadow: var(--ag-card-shadow);
  animation: ag-fade-up 0.25s ease-out both;
  transition: opacity 0.2s ease, box-shadow 0.2s ease;
}

.ag-module.is-dragging {
  opacity: 0.42;
  box-shadow: none;
}

.ag-module.is-drop-before::before,
.ag-module.is-drop-after::after {
  content: '';
  position: absolute;
  right: 18px;
  left: 18px;
  z-index: 4;
  height: 2px;
  border-radius: 999px;
  background: var(--ag-accent);
  box-shadow: 0 0 0 3px var(--ag-accent-soft);
  pointer-events: none;
}

.ag-module.is-drop-before::before {
  top: -13px;
}

.ag-module.is-drop-after::after {
  bottom: -13px;
}

.ag-module-header {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.ag-grip {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 22px;
  height: 28px;
  margin: -2px 0 0 -4px;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--ag-label-3);
  cursor: grab;
  touch-action: none;
  user-select: none;
  transition: background 0.2s ease, color 0.2s ease;
}

.ag-grip:hover {
  background: var(--ag-fill);
  color: var(--ag-label-2);
}

.ag-grip:active {
  cursor: grabbing;
}

.ag-module-heading {
  flex: 1 1 180px;
  min-width: 0;
}

.ag-module-eyebrow {
  display: block;
  margin-bottom: 3px;
  color: var(--ag-label-3);
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.12em;
  line-height: 1.4;
  text-transform: uppercase;
}

.ag-module-title {
  margin: 0;
  color: var(--ag-label);
  font-size: 20px;
  font-weight: 650;
  line-height: 1.25;
  letter-spacing: -0.025em;
}

.ag-module-caption {
  margin: 5px 0 0;
  color: var(--ag-label-2);
  font-size: 12.5px;
  line-height: 1.5;
}

.ag-module-tools {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex: 0 1 auto;
  flex-wrap: wrap;
  min-width: 0;
  margin-left: auto;
}

.ag-drag-handle {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--ag-label-3);
  cursor: grab;
  touch-action: none;
  user-select: none;
  transition:
    background 120ms ease,
    color 120ms ease,
    border-color 120ms ease;
}

.ag-drag-handle:hover {
  border-color: var(--ag-separator);
  background: var(--ag-fill);
  color: var(--ag-label);
}

.ag-drag-handle:active {
  cursor: grabbing;
}

.ag-drag-handle:focus-visible {
  outline: 2px solid var(--ag-accent);
  outline-offset: 2px;
}

.ag-drag-handle-grip {
  display: block;
  font-size: 16px;
  line-height: 1;
  letter-spacing: -2px;
}

.ag-module-body {
  min-width: 0;
}

.ag-module--overview,
.ag-module--recent {
  grid-column: 1 / -1;
}

.ag-overview-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
  align-items: stretch;
}

.ag-hero {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 4px;
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: 10px 14px;
  border: none;
  border-radius: 16px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.2s ease;
}

.ag-hero:hover {
  background: var(--ag-fill);
}

.ag-hero-eyebrow {
  color: var(--ag-label-3);
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.12em;
  line-height: 1.4;
}

.ag-hero-number {
  color: var(--ag-label);
  font-size: clamp(46px, 5.4vw, 64px);
  font-weight: 700;
  font-variant-numeric: tabular-nums lining-nums;
  letter-spacing: -0.055em;
  line-height: 0.98;
}

.ag-hero-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ag-label-2);
  font-size: 12.5px;
}

.ag-chevron {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--ag-label-3);
  transition: transform 0.25s ease;
}

.ag-chevron.is-open {
  transform: rotate(180deg);
}

.ag-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  min-width: 0;
}

.ag-metric {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
  min-height: 74px;
  padding: 12px 14px 11px;
  border: none;
  border-radius: 14px;
  background: var(--ag-fill);
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.2s ease, box-shadow 0.2s ease;
}

.ag-metric:hover {
  background: var(--ag-segment-bg);
}

.ag-metric.is-selected {
  background: var(--ag-accent-soft);
  box-shadow: inset 0 0 0 1px rgba(90, 118, 166, 0.24);
}

.ag-metric-label {
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.2;
  letter-spacing: 0.01em;
}

.ag-metric-value {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 3px;
  color: var(--ag-label);
  font-size: 21px;
  font-weight: 650;
  font-variant-numeric: tabular-nums lining-nums;
  letter-spacing: -0.025em;
  line-height: 1.2;
}

.ag-metric-unit {
  color: var(--ag-label-3);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0;
}

.ag-distribution {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 0.5px solid var(--ag-separator);
  animation: ag-fade-up 0.25s ease-out both;
}

.ag-distribution-bar {
  display: flex;
  width: 100%;
  height: 10px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--ag-fill);
}

.ag-distribution-segment {
  display: block;
  height: 100%;
  min-width: 0;
  box-shadow: inset -1px 0 0 var(--ag-card);
}

.ag-distribution-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 8px 18px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}

.ag-distribution-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--ag-label-2);
  font-size: 12.5px;
}

.ag-distribution-swatch {
  flex: 0 0 auto;
  width: 8px;
  height: 8px;
  border-radius: 999px;
}

.ag-distribution-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-distribution-count {
  color: var(--ag-label-3);
  font-variant-numeric: tabular-nums lining-nums;
  white-space: nowrap;
}

.ag-empty-inline {
  padding: 12px 2px;
  color: var(--ag-label-2);
  font-size: 13px;
  text-align: center;
}

.ag-table-wrap .ag-empty-inline {
  padding: 24px 12px;
}

.ag-kv-list {
  margin: 0;
  padding: 0;
}

.ag-kv-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 0.5px solid var(--ag-separator);
  font-size: 13px;
  line-height: 1.45;
}

.ag-kv-row:last-child {
  border-bottom: none;
  padding-bottom: 2px;
}

.ag-kv-row dt {
  flex: 0 0 auto;
  margin: 0;
  color: var(--ag-label-2);
  font-size: 12.5px;
  font-weight: 500;
}

.ag-kv-row dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--ag-label);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums lining-nums;
  text-align: right;
}

.ag-sync-note {
  margin-top: 10px;
  padding: 9px 11px;
  border-radius: 10px;
  background: var(--ag-warn-soft);
  color: var(--ag-warn);
  font-size: 12.5px;
  line-height: 1.45;
}

.ag-sync-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 14px;
}

.ag-button-primary {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-width: 100px;
  padding: 9px 18px;
  border: none;
  border-radius: 999px;
  background: var(--ag-accent);
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(90, 118, 166, 0.22);
  transition: background 0.2s ease, box-shadow 0.2s ease;
}

.ag-button-primary:hover {
  background: var(--ag-accent-strong);
}

.ag-button-primary:disabled {
  background: var(--ag-accent);
  box-shadow: none;
  cursor: default;
  opacity: 0.65;
}

.ag-sync-caption {
  color: var(--ag-label-3);
  font-size: 12px;
}

.ag-spinner {
  display: inline-block;
  flex: 0 0 auto;
  width: 14px;
  height: 14px;
  border: 2px solid rgba(110, 110, 115, 0.22);
  border-top-color: var(--ag-label-2);
  border-radius: 50%;
  animation: ag-spin 0.75s linear infinite;
}

.ag-button-primary .ag-spinner {
  border-color: rgba(255, 255, 255, 0.32);
  border-top-color: #ffffff;
}

.ag-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-switch-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ag-switch-title {
  color: var(--ag-label);
  font-size: 13px;
  font-weight: 600;
}

.ag-switch-caption {
  color: var(--ag-label-3);
  font-size: 12px;
  line-height: 1.4;
}

.ag-switch {
  appearance: none;
  position: relative;
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  width: 46px;
  height: 28px;
  padding: 2px;
  border: none;
  border-radius: 999px;
  background: var(--ag-segment-bg);
  cursor: pointer;
  transition: background 0.22s ease;
}

.ag-switch[aria-checked="true"] {
  background: var(--ag-success);
}

.ag-switch:disabled {
  cursor: default;
  opacity: 0.55;
}

.ag-switch-thumb {
  display: block;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
  transition: transform 0.22s ease;
}

.ag-switch[aria-checked="true"] .ag-switch-thumb {
  transform: translateX(18px);
}

.ag-select-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-width: 0;
}

.ag-select-wrap::after {
  content: '';
  position: absolute;
  top: 50%;
  right: 12px;
  width: 6px;
  height: 6px;
  border-right: 1.4px solid var(--ag-label-3);
  border-bottom: 1.4px solid var(--ag-label-3);
  pointer-events: none;
  transform: translateY(-70%) rotate(45deg);
}

.ag-select {
  appearance: none;
  max-width: 240px;
  min-width: 140px;
  padding: 8px 30px 8px 12px;
  border: none;
  border-radius: 10px;
  background: var(--ag-fill);
  color: var(--ag-label);
  font-size: 12.5px;
  line-height: 1.2;
  text-overflow: ellipsis;
  cursor: pointer;
}

.ag-select:disabled {
  cursor: default;
  opacity: 0.6;
}

.ag-segmented {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 11px;
  background: var(--ag-segment-bg);
}

.ag-segmented-button {
  appearance: none;
  padding: 6px 11px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--ag-label-2);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}

.ag-segmented-button:hover {
  color: var(--ag-label);
}

.ag-segmented-button.is-active {
  background: var(--ag-card);
  color: var(--ag-label);
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.08);
}

.ag-search-box {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 210px;
  height: 34px;
  padding: 0 11px;
  border-radius: 12px;
  background: var(--ag-fill);
  color: var(--ag-label-3);
  transition: box-shadow 0.2s ease;
}

.ag-search-box svg {
  flex: 0 0 auto;
}

.ag-search-input {
  width: 100%;
  min-width: 0;
  padding: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--ag-label);
  font-size: 13px;
}

.ag-search-input::placeholder {
  color: var(--ag-label-3);
}

.ag-trend-chart {
  position: relative;
  min-width: 0;
}

.ag-trend-chart svg {
  display: block;
  max-width: 100%;
  overflow: visible;
}

.ag-chart-meta {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 2px;
  color: var(--ag-label-3);
  font-size: 11.5px;
}

.ag-chart-axis-line {
  stroke: var(--ag-separator);
  stroke-width: 1;
}

.ag-chart-tick-line {
  stroke: var(--ag-separator);
  stroke-width: 1;
}

.ag-chart-axis-label {
  fill: var(--ag-label-3);
  font-family: inherit;
  font-size: 10.5px;
  font-variant-numeric: tabular-nums lining-nums;
}

.ag-chart-line {
  fill: none;
  stroke: var(--ag-accent);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ag-chart-point {
  fill: var(--ag-card);
  stroke: var(--ag-accent);
  stroke-width: 1.8;
  pointer-events: none;
}

.ag-chart-point--active {
  fill: var(--ag-accent);
  stroke: var(--ag-card);
  stroke-width: 2;
}

.ag-chart-cursor-line {
  stroke: var(--ag-accent);
  stroke-width: 1;
  stroke-dasharray: 2 3;
  opacity: 0.35;
  pointer-events: none;
}

.ag-chart-tooltip {
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--ag-tooltip-bg);
  color: var(--ag-tooltip-ink);
  font-size: 12px;
  line-height: 1.35;
  white-space: nowrap;
  pointer-events: none;
  transform: translate(-50%, -100%);
  box-shadow: 0 6px 20px rgba(29, 29, 31, 0.18);
}

.ag-chart-tooltip-day {
  font-size: 10.5px;
  opacity: 0.7;
}

.ag-chart-tooltip strong {
  font-size: 13px;
  font-weight: 650;
  font-variant-numeric: tabular-nums lining-nums;
}

.ag-chart-tooltip-meta {
  font-size: 10.5px;
  opacity: 0.65;
}

.ag-chart-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 232px;
  padding: 20px;
  color: var(--ag-label-2);
  font-size: 13px;
  text-align: center;
}

.ag-chart-state--error {
  color: var(--ag-error);
}

.ag-table-wrap {
  width: 100%;
  min-width: 0;
  overflow-x: auto;
  border-radius: 14px;
  scrollbar-width: thin;
}

.ag-table {
  width: 100%;
  min-width: 680px;
  border-collapse: separate;
  border-spacing: 0;
  table-layout: auto;
  font-size: 13px;
}

.ag-table thead th {
  padding: 0;
  border: none;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-align: left;
  white-space: nowrap;
}

.ag-table thead th:first-child {
  border-radius: 12px 0 0 12px;
}

.ag-table thead th:last-child {
  border-radius: 0 12px 12px 0;
}

.ag-th-right {
  text-align: right;
}

.ag-sort-button {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 10px 12px;
  border: none;
  background: transparent;
  color: inherit;
  font-size: inherit;
  font-weight: inherit;
  text-align: left;
  cursor: pointer;
}

.ag-th-right .ag-sort-button {
  justify-content: flex-end;
}

.ag-sort-glyph {
  flex: 0 0 auto;
  color: var(--ag-label-3);
  opacity: 0.5;
}

.ag-sort-glyph.is-asc,
.ag-sort-glyph.is-desc {
  color: var(--ag-accent);
  opacity: 1;
}

.ag-expand-header {
  width: 38px;
}

.ag-table tbody td {
  padding: 11px 12px;
  border-bottom: 0.5px solid var(--ag-separator);
  color: var(--ag-label);
  vertical-align: middle;
}

.ag-observation-row {
  cursor: pointer;
  transition: background 0.18s ease;
}

.ag-observation-row:hover td,
.ag-observation-row.is-expanded td {
  background: var(--ag-fill);
}

.ag-observation-row:focus-visible {
  outline: 2px solid var(--ag-accent);
  outline-offset: -2px;
}

.ag-time-cell {
  width: 132px;
  color: var(--ag-label-2);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums lining-nums;
  white-space: nowrap;
}

.ag-value-cell {
  color: var(--ag-label);
  font-weight: 600;
  font-variant-numeric: tabular-nums lining-nums;
  white-space: nowrap;
  text-align: right;
}

.ag-source-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
}

.ag-expand-cell {
  width: 38px;
  text-align: right;
  color: var(--ag-label-3);
}

.ag-detail-row td {
  padding: 0 12px 12px;
  background: var(--ag-fill);
  border-bottom: 0.5px solid var(--ag-separator);
}

.ag-detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 24px;
  padding-top: 8px;
}

.ag-detail-grid > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ag-detail-key {
  color: var(--ag-label-3);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.06em;
  line-height: 1.4;
}

.ag-detail-value {
  overflow-wrap: anywhere;
  color: var(--ag-label-2);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums lining-nums;
  line-height: 1.45;
}

.ag-detail-note {
  grid-column: 1 / -1;
}

.ag-footnote {
  display: flex;
  justify-content: space-between;
  gap: 4px 20px;
  flex-wrap: wrap;
  margin-top: 26px;
  padding: 0 4px;
  color: var(--ag-label-3);
  font-size: 11.5px;
  line-height: 1.6;
}

.ag-toast {
  position: fixed;
  right: clamp(16px, 2.4vw, 28px);
  bottom: 24px;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 9px;
  max-width: min(420px, calc(100vw - 32px));
  padding: 10px 14px;
  border-radius: 14px;
  background: var(--ag-card);
  color: var(--ag-label);
  font-size: 13px;
  line-height: 1.45;
  box-shadow: 0 10px 30px rgba(29, 29, 31, 0.14), 0 2px 6px rgba(29, 29, 31, 0.04);
  animation: ag-toast-in 0.25s ease-out both;
}

.ag-toast-dot {
  flex: 0 0 auto;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: var(--ag-accent);
}

.ag-toast[data-kind="success"] .ag-toast-dot {
  background: var(--ag-success);
}

.ag-toast[data-kind="warning"] .ag-toast-dot {
  background: var(--ag-warn);
}

.ag-toast[data-kind="error"] .ag-toast-dot {
  background: var(--ag-error);
}

.ag-error-card {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 24px;
  border-radius: 20px;
  background: var(--ag-card);
  box-shadow: var(--ag-card-shadow);
}

.ag-error-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  border: 1px solid var(--ag-error);
  border-radius: 50%;
  color: var(--ag-error);
  font-size: 14px;
  font-weight: 650;
}

.ag-error-copy {
  min-width: 0;
}

.ag-error-copy h2 {
  margin: 0 0 4px;
  color: var(--ag-label);
  font-size: 17px;
  font-weight: 650;
  letter-spacing: -0.015em;
}

.ag-error-copy p {
  margin: 0 0 14px;
  overflow-wrap: anywhere;
  color: var(--ag-label-2);
  font-size: 13px;
  line-height: 1.6;
}

.ag-skeleton-overview {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
}

.ag-skeleton-card {
  padding: 22px 24px;
  border-radius: 20px;
  background: var(--ag-card);
  box-shadow: var(--ag-card-shadow);
}

.ag-skeleton-card--overview,
.ag-skeleton-card--wide {
  grid-column: 1 / -1;
}

.ag-skeleton-line {
  width: 100%;
  height: 10px;
  margin-bottom: 10px;
  border-radius: 6px;
  background: var(--ag-fill);
  animation: ag-pulse 1.4s ease-in-out infinite;
}

.ag-skeleton-line--title {
  width: 34%;
  height: 17px;
  margin-bottom: 18px;
  border-radius: 8px;
}

.ag-skeleton-line--hero {
  width: 42%;
  height: 48px;
  margin-bottom: 16px;
  border-radius: 12px;
}

.ag-skeleton-line--short {
  width: 64%;
}

.ag-skeleton-line--row {
  height: 30px;
  border-radius: 8px;
}

.ag-skeleton-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.ag-skeleton-metric {
  height: 70px;
  border-radius: 14px;
  background: var(--ag-fill);
  animation: ag-pulse 1.4s ease-in-out infinite;
}

.ag-skeleton-chart {
  height: 220px;
  margin-top: 8px;
  border-radius: 14px;
  background: var(--ag-fill);
  animation: ag-pulse 1.4s ease-in-out infinite;
}

.ag-visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.ag-grip:focus-visible,
.ag-button-primary:focus-visible,
.ag-switch:focus-visible,
.ag-select:focus-visible,
.ag-segmented-button:focus-visible,
.ag-sort-button:focus-visible,
.ag-hero:focus-visible,
.ag-metric:focus-visible,
.angelica-tab:focus-visible,
.angelica-retry:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

.ag-search-box:focus-within {
  box-shadow: inset 0 0 0 1px rgba(90, 118, 166, 0.35);
}

@keyframes ag-fade-up {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes ag-fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes ag-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes ag-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.55;
  }
}

@keyframes ag-toast-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@media (min-width: 760px) {
  .ag-overview-grid {
    grid-template-columns: minmax(160px, 0.7fr) minmax(0, 2fr);
  }
}

@media (min-width: 900px) {
  .ag-modules,
  .ag-skeleton-overview {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ag-skeleton-card--overview,
  .ag-skeleton-card--wide {
    grid-column: 1 / -1;
  }
}

@media (min-width: 1000px) {
  .ag-metrics {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .ag-skeleton-metrics {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .angelica-topbar-inner {
    padding: 16px 14px 10px;
  }

  .angelica-topbar.is-compact .angelica-topbar-inner {
    padding-top: 9px;
    padding-bottom: 8px;
  }

  .angelica-header h1 {
    font-size: 28px;
  }

  .angelica-topbar.is-compact .angelica-header h1 {
    font-size: 20px;
  }

  .angelica-connection {
    width: 100%;
  }

  .angelica-connection-text {
    flex: 1 1 auto;
    max-width: none;
  }

  .angelica-content {
    padding: 18px 14px 40px;
  }

  .angelica-page {
    animation: none;
  }

  .ag-module {
    padding: 18px 16px 20px;
    border-radius: 18px;
  }

  .ag-module-header {
    gap: 8px;
    margin-bottom: 16px;
  }

  .ag-module-tools {
    flex: 1 1 100%;
    justify-content: flex-start;
    margin-left: 32px;
  }

  .ag-select-wrap {
    flex: 1 1 160px;
  }

  .ag-select {
    width: 100%;
    max-width: none;
    min-width: 0;
  }

  .ag-search-box {
    flex: 1 1 100%;
    min-width: 0;
  }

  .ag-detail-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-footnote {
    flex-direction: column;
    gap: 2px;
  }

  .ag-toast {
    right: 14px;
    bottom: 16px;
    left: 14px;
    max-width: none;
  }
}

@media (max-width: 480px) {
  .angelica-tabs {
    display: flex;
    width: 100%;
  }

  .ag-module-tools {
    margin-left: 0;
  }

  .ag-module-title {
    font-size: 18px;
  }

  .ag-hero-number {
    font-size: 46px;
  }

  .ag-sync-caption {
    flex-basis: 100%;
  }
}

body[data-ds-dark-theme] .angelica-root {
  --ag-bg: var(--dsw-alias-bg-base, #131417);
  --ag-card: var(--dsw-alias-bg-layer-2, #1b1d21);
  --ag-label: var(--dsw-alias-label-primary, #f4f4f6);
  --ag-label-2: var(--dsw-alias-label-secondary, #aeb1b6);
  --ag-label-3: var(--dsw-alias-label-tertiary, #7b7f87);
  --ag-separator: var(--dsw-alias-border-l2, #2d3036);
  --ag-accent: #8fa7ce;
  --ag-accent-strong: #a6b9da;
  --ag-accent-soft: rgba(143, 167, 206, 0.16);
  --ag-success: #7fb08d;
  --ag-success-soft: rgba(127, 176, 141, 0.16);
  --ag-fill: var(--dsw-alias-bg-layer-3, #23262b);
  --ag-segment-bg: var(--dsw-alias-bg-layer-3, #2a2d33);
  --ag-topbar-bg: rgba(19, 20, 23, 0.82);
  --ag-tooltip-bg: rgba(244, 244, 246, 0.95);
  --ag-tooltip-ink: #1d1d1f;
  --ag-warn: #c9aa7d;
  --ag-warn-soft: rgba(201, 170, 125, 0.15);
  --ag-error: #e09595;
  --ag-error-soft: rgba(224, 149, 149, 0.15);
  --ag-card-shadow: 0 1px 2px rgba(0, 0, 0, 0.3), 0 12px 32px rgba(0, 0, 0, 0.28);
  color-scheme: dark;
}

body[data-ds-dark-theme] .ag-metric.is-selected {
  box-shadow: inset 0 0 0 1px rgba(143, 167, 206, 0.28);
}

body[data-ds-dark-theme] .ag-switch-thumb {
  background: #f4f4f6;
}

@media (prefers-reduced-motion: reduce) {
  .angelica-root *,
  .angelica-root *::before,
  .angelica-root *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}

.ag-data-toolbar {
  display: flex;
  align-items: center;
  gap: 8px 10px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.ag-search-box--wide {
  flex: 1 1 280px;
  min-width: 240px;
}

.ag-data-toolbar .ag-select {
  max-width: 250px;
  min-width: 128px;
}

.ag-data-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin: 2px 0 10px;
  color: var(--ag-label-3);
  font-size: 12px;
}

.ag-data-meta > span:first-child {
  color: var(--ag-label-2);
  font-weight: 600;
}

.ag-data-meta .ag-text-button {
  margin-left: auto;
}

.ag-text-button {
  appearance: none;
  padding: 6px 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--ag-accent);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.ag-text-button:hover {
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
}

.ag-text-button:disabled {
  color: var(--ag-label-3);
  cursor: default;
  opacity: 0.55;
}

.ag-data-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 28px 0;
  color: var(--ag-label-3);
  font-size: 13px;
}

.ag-data-loading-inline {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ag-label-3);
}

.ag-data-loading-inline .ag-spinner {
  width: 12px;
  height: 12px;
  border-width: 1.5px;
}

.ag-data-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--ag-error-soft);
  color: var(--ag-error);
  font-size: 12.5px;
  line-height: 1.45;
}

.ag-data-error .ag-text-button {
  flex: 0 0 auto;
  color: var(--ag-error);
}

.ag-data-error .ag-text-button:hover {
  background: rgba(169, 84, 84, 0.12);
  color: var(--ag-error);
}

.ag-data-table-wrap {
  transition: opacity 0.2s ease;
}

.ag-data-table-wrap[aria-busy="true"] {
  opacity: 0.72;
}

.ag-data-table {
  min-width: 880px;
}

.ag-observation-table {
  min-width: 720px;
}

.ag-data-table tbody tr.ag-data-row {
  cursor: pointer;
  transition: background 0.18s ease;
}

.ag-data-table tbody tr.ag-data-row:hover td {
  background: var(--ag-fill);
}

.ag-concept-name {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ag-concept-display {
  color: var(--ag-label);
  font-weight: 600;
}

.ag-concept-id {
  color: var(--ag-label-3);
  font-family: 'SF Mono', ui-monospace, 'Cascadia Code', Consolas, monospace;
  font-size: 11px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.ag-concept-domain {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ag-subtle {
  color: var(--ag-label-3);
  font-size: 11.5px;
}

.ag-muted {
  color: var(--ag-label-3);
}

.ag-status-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
}

.ag-status-pill.is-active {
  background: var(--ag-success-soft);
  color: var(--ag-success);
}

.ag-status-pill.is-pending {
  background: var(--ag-warn-soft);
  color: var(--ag-warn);
}

.ag-status-pill.is-retired {
  background: var(--ag-fill);
  color: var(--ag-label-3);
}

.ag-top-source {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ag-expand-button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--ag-label-3);
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.ag-expand-button:hover {
  background: var(--ag-fill);
  color: var(--ag-label);
}

.ag-pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-pager-summary {
  color: var(--ag-label-3);
  font-size: 12px;
  font-variant-numeric: tabular-nums lining-nums;
}

.ag-pager-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ag-page-button {
  appearance: none;
  padding: 8px 14px;
  border: none;
  border-radius: 10px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.ag-page-button:hover {
  background: var(--ag-accent-soft);
  color: var(--ag-accent);
}

.ag-page-button:disabled {
  background: var(--ag-fill);
  color: var(--ag-label-2);
  cursor: default;
  opacity: 0.45;
}

.ag-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: flex;
  justify-content: flex-end;
  background: rgba(20, 22, 27, 0.28);
  animation: ag-fade-in 0.18s ease-out both;
}

.ag-drawer {
  display: flex;
  flex-direction: column;
  width: min(460px, 100vw);
  height: 100%;
  max-height: 100%;
  background: var(--ag-card);
  box-shadow: -12px 0 36px rgba(20, 22, 27, 0.18);
  animation: ag-drawer-in 0.22s ease-out both;
}

.ag-drawer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 20px 22px 14px;
  border-bottom: 0.5px solid var(--ag-separator);
}

.ag-drawer-header .ag-module-eyebrow {
  margin-bottom: 4px;
}

.ag-drawer-header h2 {
  margin: 0;
  color: var(--ag-label);
  font-size: 20px;
  font-weight: 650;
  line-height: 1.25;
  letter-spacing: -0.025em;
  overflow-wrap: anywhere;
}

.ag-drawer-close {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.ag-drawer-close:hover {
  background: var(--ag-segment-bg);
  color: var(--ag-label);
}

.ag-drawer-body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 16px 22px 24px;
  overflow-y: auto;
}

.ag-drawer-identity {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.ag-concept-detail-grid {
  padding-top: 0;
}

.ag-drawer-section {
  margin-top: 18px;
}

.ag-drawer-section h3 {
  margin: 0 0 8px;
  color: var(--ag-label-3);
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.ag-alias-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ag-alias-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.5;
}

.ag-drawer-muted {
  margin: 0;
  color: var(--ag-label-3);
  font-size: 12px;
  line-height: 1.5;
}

.ag-source-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.ag-source-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 0;
  border-bottom: 0.5px solid var(--ag-separator);
}

.ag-source-list li:last-child {
  border-bottom: none;
}

.ag-drawer-source-count {
  color: var(--ag-label-3);
  font-size: 11.5px;
  line-height: 1.4;
  text-align: right;
  font-variant-numeric: tabular-nums lining-nums;
}

.ag-drawer-actions {
  margin-top: 20px;
}

.ag-drawer-actions .ag-button-primary {
  width: 100%;
}

.ag-page-button:focus-visible,
.ag-text-button:focus-visible,
.ag-expand-button:focus-visible,
.ag-drawer-close:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

@keyframes ag-drawer-in {
  from {
    opacity: 0.4;
    transform: translateX(18px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

body[data-ds-dark-theme] .ag-drawer-backdrop {
  background: rgba(0, 0, 0, 0.46);
}

@media (max-width: 720px) {
  .ag-search-box--wide {
    flex: 1 1 100%;
    min-width: 0;
  }

  .ag-data-toolbar .ag-select-wrap {
    flex: 1 1 150px;
  }

  .ag-data-toolbar .ag-select {
    width: 100%;
    max-width: none;
    min-width: 0;
  }

  .ag-data-meta .ag-text-button {
    margin-left: 0;
  }

  .ag-pager {
    flex-direction: column;
    align-items: flex-start;
  }

  .ag-drawer {
    width: 100vw;
  }

  .ag-drawer-header {
    padding: 16px 16px 12px;
  }

  .ag-drawer-body {
    padding: 14px 16px 22px;
  }
}

.ag-health {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}

.ag-health .ag-modules {
  grid-template-columns: minmax(0, 1fr);
}

.ag-health-rail {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.ag-health-main {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}

.ag-health-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 2px 2px 0;
}

.ag-health-heading {
  min-width: 0;
}

.ag-health-eyebrow {
  display: block;
  color: var(--ag-label-3);
  font-size: 10.5px;
  font-weight: 650;
  letter-spacing: 0.14em;
  line-height: 1.4;
}

.ag-health-title {
  margin: 3px 0 0;
  color: var(--ag-label);
  font-size: clamp(30px, 3.3vw, 38px);
  font-weight: 700;
  letter-spacing: -0.035em;
  line-height: 1.08;
}

.ag-health-subtitle {
  margin: 8px 0 0;
  color: var(--ag-label-2);
  font-size: 12.5px;
  line-height: 1.55;
}

.ag-health-chips {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  flex: 0 1 auto;
  min-width: 0;
}

.ag-health-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 4px 10px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 999px;
  background: var(--ag-card);
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.3;
  white-space: nowrap;
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.03);
}

.ag-health-chip-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
}

.ag-health-chip-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--ag-success);
}

.ag-rail-card {
  min-width: 0;
  padding: 18px;
  border-radius: 20px;
  background: var(--ag-card);
  box-shadow: var(--ag-card-shadow);
  animation: ag-fade-up 0.25s ease-out both;
}

.ag-rail-profile-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ag-rail-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 46px;
  height: 46px;
  border-radius: 16px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-size: 19px;
  font-weight: 700;
  line-height: 1;
}

.ag-rail-profile-copy {
  min-width: 0;
}

.ag-rail-name {
  margin: 2px 0 0;
  color: var(--ag-label);
  font-size: 17px;
  font-weight: 650;
  letter-spacing: -0.02em;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.ag-rail-sub {
  margin: 3px 0 0;
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.45;
}

.ag-rail-meta {
  margin: 16px 0 0;
  padding: 0;
}

.ag-rail-meta > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-top: 0.5px solid var(--ag-separator);
  font-size: 11.5px;
  line-height: 1.45;
}

.ag-rail-meta dt {
  flex: 0 0 auto;
  margin: 0;
  color: var(--ag-label-3);
}

.ag-rail-meta dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--ag-label-2);
  font-variant-numeric: tabular-nums lining-nums;
  text-align: right;
}

.ag-rail-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.ag-rail-title {
  margin: 2px 0 0;
  color: var(--ag-label);
  font-size: 15.5px;
  font-weight: 650;
  letter-spacing: -0.015em;
  line-height: 1.3;
}

.ag-rail-date {
  flex: 0 0 auto;
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.5;
  white-space: nowrap;
}

.ag-rail-card-action {
  display: inline-flex;
  flex: 0 0 auto;
  margin: -4px -7px 0 0;
}

.ag-rail-review-list {
  min-width: 0;
}

.ag-rail-review-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-rail-review-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.4;
}

.ag-rail-review-tag {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--ag-fill);
  color: var(--ag-label-3);
  font-size: 10px;
  line-height: 1.5;
}

.ag-rail-review-value {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  color: var(--ag-label);
  font-size: 14px;
  font-weight: 650;
  font-variant-numeric: tabular-nums lining-nums;
  line-height: 1.35;
  white-space: nowrap;
}

.ag-rail-review-value.is-empty {
  color: var(--ag-label-3);
  font-size: 11.5px;
  font-weight: 500;
}

.ag-rail-review-unit {
  color: var(--ag-label-3);
  font-size: 10.5px;
  font-weight: 500;
}

.ag-rail-note {
  margin: 8px 0 0;
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.45;
}

.ag-rail-link {
  appearance: none;
  padding: 4px 7px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--ag-accent);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.ag-rail-link:hover {
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
}

.ag-rail-link:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

.ag-rail-sync .ag-sync-actions {
  align-items: flex-start;
}

.ag-rail-sync .ag-sync-caption {
  flex-basis: 100%;
}

.ag-panel-eyebrow {
  display: block;
  margin-bottom: 2px;
  color: var(--ag-label-3);
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.12em;
  line-height: 1.4;
  text-transform: uppercase;
}

.ag-metric--static {
  cursor: default;
}

.ag-metric--static:hover {
  background: var(--ag-fill);
}

.ag-summary-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
}

.ag-coverage-card,
.ag-week-card {
  min-width: 0;
  padding: 16px 17px;
  border-radius: 16px;
  background: var(--ag-fill);
}

.ag-coverage-number-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin-top: 2px;
}

.ag-coverage-number {
  color: var(--ag-accent);
  font-size: 33px;
  font-weight: 700;
  font-variant-numeric: tabular-nums lining-nums;
  letter-spacing: -0.04em;
  line-height: 1;
}

.ag-coverage-percent {
  color: var(--ag-accent);
  font-size: 15px;
  font-weight: 650;
}

.ag-coverage-label {
  color: var(--ag-label-3);
  font-size: 11.5px;
}

.ag-coverage-bar {
  height: 7px;
  margin-top: 14px;
  border-radius: 999px;
  background: var(--ag-segment-bg);
  overflow: hidden;
}

.ag-coverage-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--ag-accent);
  transition: width 0.3s ease;
}

.ag-coverage-legend {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 10px;
  margin-top: 11px;
  color: var(--ag-label-2);
  font-size: 11px;
  line-height: 1.45;
}

.ag-coverage-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.ag-coverage-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.ag-coverage-dot--observed {
  background: var(--ag-accent);
}

.ag-coverage-dot--empty {
  background: var(--ag-label-3);
  opacity: 0.55;
}

.ag-coverage-total {
  margin-left: auto;
  color: var(--ag-label-3);
}

.ag-coverage-note,
.ag-week-note {
  margin: 11px 0 0;
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.5;
}

.ag-week-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.ag-week-title {
  margin: 2px 0 0;
  color: var(--ag-label);
  font-size: 14.5px;
  font-weight: 650;
  letter-spacing: -0.01em;
  line-height: 1.3;
}

.ag-week-range {
  flex: 0 0 auto;
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.5;
  white-space: nowrap;
}

.ag-week-rows {
  margin-top: 8px;
}

.ag-week-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-week-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.4;
}

.ag-week-tag {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--ag-segment-bg);
  color: var(--ag-label-3);
  font-size: 10px;
  line-height: 1.5;
}

.ag-week-value {
  display: inline-flex;
  align-items: baseline;
  gap: 3px;
  color: var(--ag-label);
  font-size: 18px;
  font-weight: 650;
  font-variant-numeric: tabular-nums lining-nums;
  letter-spacing: -0.02em;
  line-height: 1.3;
  white-space: nowrap;
}

.ag-week-value.is-empty {
  color: var(--ag-label-3);
  font-size: 11.5px;
  font-weight: 500;
}

.ag-week-unit {
  color: var(--ag-label-3);
  font-size: 10.5px;
  font-weight: 500;
}

.ag-summary-error {
  margin: 10px 2px 0;
  color: var(--ag-error);
  font-size: 12px;
  line-height: 1.5;
}

.ag-settings {
  min-width: 0;
}

.ag-settings-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin: 0 2px 22px;
}

.ag-settings-heading {
  min-width: 0;
}

.ag-settings-eyebrow {
  display: block;
  color: var(--ag-label-3);
  font-size: 10.5px;
  font-weight: 650;
  letter-spacing: 0.14em;
  line-height: 1.4;
}

.ag-settings-title {
  margin: 3px 0 0;
  color: var(--ag-label);
  font-size: clamp(28px, 3vw, 34px);
  font-weight: 700;
  letter-spacing: -0.035em;
  line-height: 1.08;
}

.ag-settings-subtitle {
  margin: 8px 0 0;
  color: var(--ag-label-2);
  font-size: 12.5px;
  line-height: 1.55;
}

.ag-settings-head-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.ag-settings-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
}

.ag-profile-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.ag-profile-row {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 0;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-profile-row:first-child {
  padding-top: 0;
  border-top: none;
}

.ag-profile-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-size: 15px;
  font-weight: 700;
  line-height: 1;
}

.ag-profile-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 auto;
  min-width: 0;
}

.ag-profile-name {
  color: var(--ag-label);
  font-size: 13.5px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.ag-profile-id {
  color: var(--ag-label-3);
  font-size: 11px;
  font-variant-numeric: tabular-nums lining-nums;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.ag-settings-badge {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}

.ag-profile-row:not(.is-active) .ag-settings-badge {
  background: var(--ag-fill);
  color: var(--ag-label-3);
}

.ag-settings-note {
  margin: 12px 0 0;
  color: var(--ag-label-3);
  font-size: 11.5px;
  line-height: 1.55;
}

.ag-settings-error {
  margin: 0 0 8px;
  color: var(--ag-error);
  font-size: 12px;
  line-height: 1.5;
}

.ag-settings-path {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-settings-path-label {
  color: var(--ag-label-3);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.06em;
  line-height: 1.4;
}

.ag-settings-path code {
  display: block;
  padding: 8px 10px;
  border-radius: 9px;
  overflow-wrap: anywhere;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;
  font-size: 11px;
  line-height: 1.5;
  user-select: all;
}

.ag-settings-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 14px;
}

.ag-settings-actions .ag-text-button:first-child {
  margin-left: -8px;
}

.ag-health-skeleton .ag-health-main {
  min-width: 0;
}

@media (min-width: 800px) {
  .ag-summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 900px) {
  .ag-settings-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .ag-health-head {
    flex-direction: column;
    align-items: stretch;
  }

  .ag-health-chips {
    justify-content: flex-start;
  }

  .ag-summary-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 720px) {
  .ag-health {
    gap: 18px;
  }

  .ag-health-main {
    gap: 18px;
  }

  .ag-rail-card {
    padding: 16px;
    border-radius: 18px;
  }

  .ag-settings-head {
    align-items: flex-start;
    flex-direction: column;
    margin-bottom: 18px;
  }

  .ag-settings-head-actions {
    margin-left: -8px;
  }

  .ag-settings-grid {
    gap: 18px;
  }
}

@media (max-width: 1019px) {
  .ag-health-main {
    order: 1;
  }

  .ag-health-rail {
    order: 2;
  }
}

@media (min-width: 760px) {
  .ag-health .ag-overview-grid {
    grid-template-columns: minmax(230px, 0.9fr) minmax(0, 2fr);
  }
}

/* Business pages: diet and training */

.ag-business {
  display: flex;
  flex-direction: column;
  gap: 22px;
  min-width: 0;
}

.ag-business-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
}

.ag-business-head > div:first-child {
  flex: 1 1 320px;
  min-width: 0;
}

.ag-business-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
}

.ag-business-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 22px;
  align-items: start;
}

.ag-business-main,
.ag-business-rail {
  display: flex;
  flex-direction: column;
  gap: 22px;
  min-width: 0;
}

.ag-business .ag-module {
  padding: 20px 22px 22px;
}

.ag-business .ag-module-header > div:first-child {
  flex: 1 1 200px;
  min-width: 0;
}

.ag-business .ag-module-header > .ag-pill {
  flex: 0 0 auto;
  margin-top: 2px;
}

.ag-business > .ag-error-card {
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 14px;
  box-shadow: none;
  color: var(--ag-error);
  font-size: 12.5px;
}

.ag-business > .ag-error-card > span {
  flex: 1 1 auto;
  min-width: 0;
}

.ag-business-note {
  margin-top: 10px;
}

.ag-datebar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.ag-day-button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 34px;
  padding: 0;
  border: none;
  border-radius: 10px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.ag-day-button:hover {
  background: var(--ag-accent-soft);
  color: var(--ag-label);
}

.ag-day-button:disabled {
  cursor: default;
  opacity: 0.45;
}

.ag-input {
  width: 100%;
  min-width: 0;
  padding: 9px 11px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 10px;
  outline: none;
  background: var(--ag-card);
  color: var(--ag-label);
  font-size: 13px;
  line-height: 1.35;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.ag-input:focus {
  border-color: var(--ag-accent);
  box-shadow: var(--ag-focus);
}

.ag-input::placeholder {
  color: var(--ag-label-3);
}

.ag-date-input {
  width: 148px;
  flex: 0 0 auto;
  padding: 7px 10px;
  border-color: transparent;
  background: var(--ag-fill);
  font-size: 12.5px;
}

.ag-textarea {
  min-height: 76px;
  resize: vertical;
}

.ag-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 22px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}

.ag-pill--muted {
  background: var(--ag-fill);
  color: var(--ag-label-2);
}

.ag-pill--success {
  background: var(--ag-success-soft);
  color: var(--ag-success);
}

.ag-pill .ag-spinner {
  width: 11px;
  height: 11px;
  border-width: 1.5px;
}

.ag-info-list {
  display: flex;
  flex-direction: column;
}

.ag-info-list > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 14px;
  padding: 9px 0;
  border-top: 0.5px solid var(--ag-separator);
  font-size: 12.5px;
}

.ag-info-list > div:first-child {
  padding-top: 0;
  border-top: none;
}

.ag-info-list span {
  flex: 0 0 auto;
  color: var(--ag-label-2);
}

.ag-info-list strong {
  min-width: 0;
  color: var(--ag-label);
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}

.ag-form-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.ag-form-field > span {
  color: var(--ag-label-2);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.4;
}

.ag-form-field .ag-select {
  width: 100%;
  max-width: none;
  min-width: 0;
  padding: 9px 30px 9px 11px;
  border: 0.5px solid var(--ag-separator);
  background: var(--ag-card);
}

.ag-business-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ag-form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  margin: 0;
}

.ag-form-grid--two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.ag-form-grid--three {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.ag-form-grid--six {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.ag-form-hint {
  margin: 8px 0 0;
  color: var(--ag-label-3);
  font-size: 11.5px;
  line-height: 1.45;
}

.ag-form-error {
  padding: 9px 11px;
  border-radius: 10px;
  background: var(--ag-error-soft);
  color: var(--ag-error);
  font-size: 12px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.ag-form-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 3px;
}

.ag-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(18, 19, 23, 0.44);
  backdrop-filter: blur(3px);
  animation: ag-fade-in 0.18s ease-out both;
  overscroll-behavior: contain;
}

.ag-modal {
  display: flex;
  flex-direction: column;
  width: min(780px, 100%);
  max-height: calc(100vh - 48px);
  overflow: hidden;
  border-radius: 20px;
  background: var(--ag-card);
  color: var(--ag-label);
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.34), 0 2px 10px rgba(0, 0, 0, 0.1);
  animation: ag-fade-up 0.2s ease-out both;
}

.ag-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex: 0 0 auto;
  gap: 16px;
  padding: 20px 24px 15px;
  border-bottom: 0.5px solid var(--ag-separator);
}

.ag-modal-header-actions {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 8px;
}

.ag-modal-header .ag-module-eyebrow {
  margin-bottom: 2px;
}

.ag-modal-title {
  margin: 0;
  color: var(--ag-label);
  font-size: 22px;
  font-weight: 650;
  letter-spacing: -0.025em;
  line-height: 1.25;
}

.ag-modal-close {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.ag-modal-close:hover {
  background: var(--ag-accent-soft);
  color: var(--ag-label);
}

.ag-modal-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 24px 22px;
}

.ag-modal-footer {
  display: flex;
  justify-content: flex-end;
  flex: 0 0 auto;
  gap: 8px;
  padding: 14px 24px;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-health-chat-state {
  display: flex;
  flex: 1 1 auto;
  min-height: 220px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 24px 12px;
  text-align: center;
}

.ag-health-coach-fallback {
  max-width: 520px;
  margin-top: 0;
  text-align: left;
}

.ag-health-chat-state-title {
  margin: 0;
  color: var(--ag-label);
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.015em;
}

.ag-health-chat-state-text {
  max-width: 520px;
  margin: 0;
  color: var(--ag-label-2);
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.ag-health-spinner {
  display: inline-block;
  width: 14px;
  height: 14px;
  flex: 0 0 auto;
  border: 1.5px solid var(--ag-separator);
  border-top-color: var(--ag-accent);
  border-radius: 50%;
  animation: ag-health-spin 0.85s linear infinite;
}

.ag-health-chat-messages {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 12px;
}

.ag-health-chat-welcome {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 4px 0;
}

.ag-health-chat-welcome-mark {
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  border-radius: 11px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-size: 15px;
  font-weight: 750;
  line-height: 1;
}

.ag-health-chat-welcome-copy {
  min-width: 0;
  color: var(--ag-label-2);
  font-size: 13px;
  line-height: 1.65;
}

.ag-health-chat-welcome-copy strong {
  display: block;
  margin-bottom: 3px;
  color: var(--ag-label);
  font-size: 14px;
  font-weight: 650;
}

.ag-health-chat-welcome-copy p {
  margin: 0;
}

.ag-health-message {
  max-width: 88%;
  padding: 10px 14px;
  border-radius: 16px;
  font-size: 14px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}

.ag-health-message.is-user {
  align-self: flex-end;
  max-width: 82%;
  border-bottom-right-radius: 5px;
  background: var(--ag-accent);
  color: var(--ag-bg);
  white-space: pre-wrap;
}

.ag-health-message.is-assistant {
  align-self: flex-start;
  border-bottom-left-radius: 5px;
  background: var(--ag-fill);
  color: var(--ag-label);
}

.ag-health-message.is-live {
  border: 0.5px solid var(--ag-separator);
}

.ag-health-message strong {
  font-weight: 650;
}

.ag-health-paragraph {
  margin: 0 0 8px;
}

.ag-health-paragraph:last-child {
  margin-bottom: 0;
}

.ag-health-table-wrap {
  margin: 8px 0;
  overflow-x: auto;
  border: 0.5px solid var(--ag-separator);
  border-radius: 10px;
  background: var(--ag-card);
}

.ag-health-table-wrap:first-child {
  margin-top: 0;
}

.ag-health-table-wrap:last-child {
  margin-bottom: 0;
}

.ag-health-table {
  width: 100%;
  min-width: max-content;
  border-collapse: collapse;
  font-size: 12.5px;
  line-height: 1.5;
}

.ag-health-table th,
.ag-health-table td {
  padding: 7px 10px;
  border-bottom: 0.5px solid var(--ag-separator);
  vertical-align: top;
  white-space: nowrap;
}

.ag-health-table th {
  background: var(--ag-fill);
  color: var(--ag-label);
  font-weight: 650;
}

.ag-health-table td {
  color: var(--ag-label-2);
}

.ag-health-table tbody tr:last-child td {
  border-bottom: 0;
}

.ag-health-heading {
  margin: 0 0 6px;
  color: var(--ag-label);
  font-size: 14.5px;
  font-weight: 650;
  line-height: 1.5;
}

.ag-health-list {
  margin: 0 0 8px;
  padding-left: 20px;
}

.ag-health-list:last-child {
  margin-bottom: 0;
}

.ag-health-list li {
  margin: 2px 0;
}

.ag-health-list li::marker {
  color: var(--ag-label-3);
}

.ag-health-message code {
  padding: 1px 4px;
  border-radius: 5px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12.5px;
}

.ag-health-message.is-user code {
  background: rgba(255, 255, 255, 0.18);
  color: inherit;
}

.ag-health-code {
  margin: 8px 0;
  padding: 10px 12px;
  overflow-x: auto;
  border-radius: 10px;
  background: var(--ag-card);
  color: var(--ag-label);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12.5px;
  line-height: 1.5;
  white-space: pre-wrap;
}

.ag-health-code:first-child {
  margin-top: 0;
}

.ag-health-code:last-child {
  margin-bottom: 0;
}

.ag-health-code code {
  padding: 0;
  background: transparent;
  color: inherit;
  font-size: inherit;
}

.ag-health-chat-alert {
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--ag-error-soft);
  color: var(--ag-error);
  font-size: 12.5px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.ag-health-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 2px 0;
  color: var(--ag-label-2);
  font-size: 12.5px;
  line-height: 1.5;
}

.ag-health-chat-new {
  appearance: none;
  padding: 6px 10px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 999px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.ag-health-chat-new:hover {
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
}

.ag-health-chat-composer {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  width: 100%;
}

.ag-health-chat-input {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 42px;
  max-height: 132px;
  padding: 10px 12px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 14px;
  background: var(--ag-bg);
  color: var(--ag-label);
  font: inherit;
  font-size: 13.5px;
  line-height: 1.5;
  outline: none;
  resize: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.ag-health-chat-input::placeholder {
  color: var(--ag-label-3);
}

.ag-health-chat-input:focus {
  border-color: transparent;
  box-shadow: var(--ag-focus);
}

.ag-health-chat-input:disabled {
  opacity: 0.65;
  cursor: default;
}

.ag-health-chat-send,
.ag-health-chat-stop {
  appearance: none;
  flex: 0 0 auto;
  height: 42px;
  padding: 0 16px;
  border-radius: 12px;
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  line-height: 1;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, opacity 0.2s ease;
}

.ag-health-chat-send {
  border: 0.5px solid transparent;
  background: var(--ag-accent);
  color: var(--ag-bg);
}

.ag-health-chat-send:hover:not(:disabled) {
  background: var(--ag-accent-strong);
}

.ag-health-chat-send:disabled {
  opacity: 0.45;
  cursor: default;
}

.ag-health-chat-stop {
  border: 0.5px solid var(--ag-separator);
  background: var(--ag-fill);
  color: var(--ag-label);
}

.ag-health-chat-stop:hover:not(:disabled) {
  background: var(--ag-accent-soft);
}

.ag-health-chat-stop:disabled {
  opacity: 0.55;
  cursor: default;
}

.ag-health-chat-new:focus-visible,
.ag-health-chat-send:focus-visible,
.ag-health-chat-stop:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

@keyframes ag-health-spin {
  to {
    transform: rotate(360deg);
  }
}

.ag-diet-overview {
  display: grid;
  grid-template-columns: minmax(140px, 190px) minmax(0, 1fr);
  gap: 24px;
  align-items: center;
}

.ag-donut-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 190px;
  aspect-ratio: 1;
}

.ag-donut {
  display: block;
  width: 100%;
  height: auto;
  transform: rotate(-90deg);
}

.ag-donut-track {
  fill: none;
  stroke: var(--ag-fill);
  stroke-width: 14;
}

.ag-donut-segment {
  fill: none;
  stroke-width: 14;
  stroke-linecap: butt;
  transition: stroke-dasharray 0.3s ease;
}

.ag-donut-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  text-align: center;
  pointer-events: none;
}

.ag-donut-center span {
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.4;
}

.ag-donut-center strong {
  color: var(--ag-label);
  font-size: 24px;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}

.ag-macro-list {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ag-macro-row {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-macro-row:first-child {
  padding-top: 0;
  border-top: none;
}

.ag-macro-swatch {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.ag-macro-swatch--protein {
  background: var(--ag-accent);
}

.ag-macro-swatch--fat {
  background: var(--ag-warn);
}

.ag-macro-swatch--carb {
  background: var(--ag-success);
}

.ag-macro-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ag-macro-main strong {
  color: var(--ag-label);
  font-size: 12.5px;
  font-weight: 600;
}

.ag-macro-main span {
  color: var(--ag-label-3);
  font-size: 10.5px;
}

.ag-macro-amount {
  color: var(--ag-label);
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.ag-macro-percent {
  min-width: 34px;
  color: var(--ag-label-3);
  font-size: 11.5px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.ag-macro-other {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 0.5px solid var(--ag-separator);
  color: var(--ag-label-2);
  font-size: 11.5px;
}

.ag-meal-block + .ag-meal-block {
  margin-top: 17px;
  padding-top: 17px;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-meal-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.ag-meal-head h4 {
  margin: 0;
  color: var(--ag-label);
  font-size: 13px;
  font-weight: 650;
}

.ag-meal-head span {
  color: var(--ag-label-3);
  font-size: 11.5px;
}

.ag-meal-empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--ag-fill);
  color: var(--ag-label-3);
  font-size: 12.5px;
}

.ag-diet-entry {
  margin-top: 8px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--ag-fill);
}

.ag-diet-entry-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.ag-diet-entry-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.ag-diet-entry-meta strong {
  color: var(--ag-label);
  font-size: 12.5px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.ag-food-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.ag-food-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: baseline;
  gap: 10px;
  padding: 7px 0;
  border-top: 0.5px solid var(--ag-separator);
  font-size: 12px;
}

.ag-food-name {
  min-width: 0;
  color: var(--ag-label);
  overflow-wrap: anywhere;
}

.ag-food-grams {
  color: var(--ag-label-3);
  font-size: 11px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.ag-food-energy {
  color: var(--ag-label-2);
  font-size: 11.5px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.ag-diet-notes,
.ag-session-notes,
.ag-plan-notes {
  margin: 10px 0 0;
  padding-top: 9px;
  border-top: 0.5px solid var(--ag-separator);
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.ag-session-notes,
.ag-plan-notes {
  color: var(--ag-label-3);
  font-size: 11.5px;
}

.ag-diet-entry-foot {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 0.5px solid var(--ag-separator);
  color: var(--ag-label-2);
  font-size: 11.5px;
}

.ag-diet-builder {
  margin-top: 2px;
  padding: 14px;
  border-radius: 14px;
  background: var(--ag-fill);
}

.ag-diet-builder-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.ag-diet-builder-head > div {
  min-width: 0;
}

.ag-diet-builder-head .ag-module-caption {
  margin-top: 1px;
}

.ag-food-results {
  max-height: 230px;
  margin: 10px 0 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-food-result {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 0.5px solid var(--ag-separator);
}

.ag-food-result-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ag-food-result-main strong {
  color: var(--ag-label);
  font-size: 12.5px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.ag-food-result-main small {
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.4;
}

.ag-food-result-side {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}

.ag-food-result-energy {
  color: var(--ag-label-2);
  font-size: 11px;
  white-space: nowrap;
}

.ag-diet-custom {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-diet-custom summary {
  color: var(--ag-accent);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.ag-diet-custom-body {
  margin-top: 12px;
}

.ag-diet-builder-empty {
  margin: 10px 0 0;
}

.ag-draft-items {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
}

.ag-draft-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 0;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-draft-item-main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ag-draft-item-main strong {
  color: var(--ag-label);
  font-size: 12.5px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.ag-draft-item-main span {
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.45;
}

.ag-draft-grams {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 5px;
  width: 88px;
}

.ag-draft-grams .ag-input {
  padding: 6px 8px;
  font-size: 12px;
  text-align: right;
}

.ag-plan-list,
.ag-session-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ag-plan-item {
  padding: 14px 16px;
  border-radius: 14px;
  background: var(--ag-fill);
}

.ag-plan-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.ag-plan-head > div {
  min-width: 0;
}

.ag-plan-head h4 {
  margin: 0;
  color: var(--ag-label);
  font-size: 14px;
  font-weight: 650;
  overflow-wrap: anywhere;
}

.ag-plan-head > div > span {
  display: block;
  margin-top: 2px;
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.45;
}

.ag-plan-head .ag-pill {
  flex: 0 0 auto;
}

.ag-plan-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 12px;
  margin-top: 7px;
  color: var(--ag-label-3);
  font-size: 11.5px;
}

.ag-plan-content {
  margin: 10px 0 0;
  padding-top: 10px;
  border-top: 0.5px solid var(--ag-separator);
  color: var(--ag-label-2);
  font-size: 12.5px;
  line-height: 1.62;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.ag-plan-notes {
  margin-top: 8px;
  padding-top: 0;
  border-top: none;
}

.ag-plan-header-actions {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 8px;
}

.ag-plan-row-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex: 0 0 auto;
  flex-wrap: wrap;
  gap: 8px;
}

.ag-plan-modal {
  width: min(940px, 100%);
}

.ag-plan-admin {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ag-plan-admin-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.ag-plan-admin-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 4px;
}

.ag-plan-draft-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ag-plan-draft {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ag-plan-draft-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ag-plan-draft-head strong {
  color: var(--ag-label);
  font-size: 12px;
  font-weight: 650;
}

.ag-session-card {
  padding: 14px 16px;
  border-radius: 16px;
  background: var(--ag-fill);
}

.ag-session-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.ag-session-title {
  margin: 0 0 6px;
  color: var(--ag-label);
  font-size: 14px;
  font-weight: 650;
  overflow-wrap: anywhere;
}

.ag-session-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.ag-session-time {
  color: var(--ag-label-3);
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
}

.ag-metric-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.ag-metric-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 9px 10px;
  border-radius: 10px;
  background: var(--ag-card);
}

.ag-metric-cell span {
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-metric-cell strong {
  color: var(--ag-label);
  font-size: 13px;
  font-weight: 650;
  line-height: 1.35;
  font-variant-numeric: tabular-nums;
}

.ag-activity-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 10px;
}

.ag-activity-card {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  padding: 13px 14px;
  border-radius: 14px;
  background: var(--ag-fill);
}

.ag-activity-card span {
  color: var(--ag-label-2);
  font-size: 11.5px;
}

.ag-activity-card strong {
  color: var(--ag-label);
  font-size: 18px;
  font-weight: 650;
  letter-spacing: -0.02em;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.ag-activity-card small {
  color: var(--ag-label-3);
  font-size: 10.5px;
}

.ag-reference-block {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-reference-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ag-reference-head h4 {
  margin: 0;
  color: var(--ag-label);
  font-size: 13.5px;
  font-weight: 650;
}

.ag-reference-head span {
  color: var(--ag-label-3);
  font-size: 11.5px;
}

.ag-reference-list {
  display: flex;
  flex-direction: column;
  margin-top: 10px;
}

.ag-reference-item {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
  padding: 8px 0;
  border-top: 0.5px solid var(--ag-separator);
  color: var(--ag-label-2);
  font-size: 11.5px;
}

.ag-reference-item strong {
  min-width: 66px;
  color: var(--ag-label);
  font-weight: 600;
}

.ag-reference-empty {
  margin: 10px 0 0;
  color: var(--ag-label-3);
  font-size: 12px;
}

.ag-week-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.ag-week-stats > div {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  padding: 10px;
  border-radius: 10px;
  background: var(--ag-fill);
}

.ag-week-stats span {
  color: var(--ag-label-3);
  font-size: 10.5px;
}

.ag-week-stats strong {
  color: var(--ag-label);
  font-size: 13px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}

.ag-type-summary {
  margin-top: 12px;
}

.ag-type-summary-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-top: 0.5px solid var(--ag-separator);
  font-size: 12px;
}

.ag-type-summary-row span {
  color: var(--ag-label-2);
}

.ag-type-summary-row strong {
  color: var(--ag-label);
  font-weight: 600;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

@media (min-width: 1100px) {
  .ag-business-grid {
    grid-template-columns: minmax(0, 1fr) minmax(270px, 0.42fr);
  }
}

@media (max-width: 900px) {
  .ag-business-head {
    align-items: flex-start;
    flex-direction: column;
  }

  .ag-business-head > div:first-child {
    flex: 0 0 auto;
  }

  .ag-business-actions {
    justify-content: flex-start;
  }
}

@media (max-width: 720px) {
  .ag-form-grid--two,
  .ag-form-grid--three,
  .ag-form-grid--six {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-diet-overview {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-donut-wrap {
    max-width: 170px;
    margin: 0 auto;
  }

  .ag-week-stats {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-modal-backdrop {
    align-items: flex-start;
    padding: 16px;
  }

  .ag-modal {
    max-height: calc(100vh - 32px);
  }

  .ag-modal-header {
    padding: 18px 18px 13px;
  }

  .ag-modal-body {
    padding: 18px;
  }

  .ag-business .ag-module {
    padding: 18px 18px 20px;
  }

  .ag-macro-row {
    grid-template-columns: 10px minmax(0, 1fr) auto;
  }

  .ag-macro-percent {
    display: none;
  }
}

/* New layout: persistent overview rail + five-directory workspace */

.angelica-topbar .angelica-topbar-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: nowrap;
  gap: 16px;
  max-width: 1560px;
  padding: 12px clamp(18px, 3vw, 32px);
}

.angelica-brand {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 10px;
  min-width: 0;
}

.angelica-brand-mark {
  display: inline-grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border-radius: 11px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-size: 17px;
  font-weight: 750;
  letter-spacing: -0.03em;
  line-height: 1;
}

.angelica-brand-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.angelica-brand-name {
  color: var(--ag-label);
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.025em;
  line-height: 1.1;
}

.angelica-brand-sub {
  margin-top: 2px;
  color: var(--ag-label-2);
  font-size: 10.5px;
  letter-spacing: 0.02em;
  line-height: 1.3;
  white-space: nowrap;
}

.angelica-topbar .angelica-topbar-inner .angelica-nav-tabs {
  margin: 0 auto;
  flex: 0 1 auto;
}

.angelica-topbar.is-compact .angelica-tabs {
  margin-top: 0;
}

.angelica-topbar-actions {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 8px;
}

.angelica-health-coach-button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 38px;
  margin: 0;
  padding: 0 12px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 999px;
  background: var(--ag-card);
  color: var(--ag-accent-strong);
  font: inherit;
  font-size: 12.5px;
  font-weight: 650;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.angelica-health-coach-button:hover {
  border-color: transparent;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
}

.angelica-health-coach-button.is-active {
  border-color: transparent;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
}

.angelica-health-coach-button:disabled {
  opacity: 0.5;
  cursor: default;
}

.angelica-profile-button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 260px;
  margin: 0;
  padding: 4px 10px 4px 5px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 999px;
  background: var(--ag-card);
  color: var(--ag-label);
  font: inherit;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.04);
  transition: background 0.2s ease, border-color 0.2s ease;
}

.angelica-profile-button:hover:not(:disabled) {
  background: var(--ag-fill);
}

.angelica-profile-button:disabled {
  opacity: 0.65;
  cursor: default;
}

.angelica-profile-avatar {
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  flex: 0 0 auto;
  border-radius: 999px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1;
}

.angelica-profile-name {
  min-width: 0;
  max-width: 140px;
  overflow: hidden;
  color: var(--ag-label);
  font-size: 12.5px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.angelica-profile-dot {
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  margin-left: 2px;
  border-radius: 999px;
  background: var(--ag-label-3);
}

.angelica-profile-dot[data-state="ok"] {
  background: var(--ag-success);
}

.angelica-profile-dot[data-state="loading"] {
  background: var(--ag-warn);
}

.angelica-profile-dot[data-state="error"] {
  background: var(--ag-error);
}

.angelica-gear-button {
  appearance: none;
  display: inline-grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  margin: 0;
  padding: 0;
  border: 0.5px solid var(--ag-separator);
  border-radius: 12px;
  background: var(--ag-card);
  color: var(--ag-label-2);
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.angelica-gear-button:hover:not(:disabled) {
  background: var(--ag-fill);
  color: var(--ag-label);
}

.angelica-gear-button:disabled {
  opacity: 0.5;
  cursor: default;
}

.angelica-health-coach-button:focus-visible,
.angelica-profile-button:focus-visible,
.angelica-gear-button:focus-visible,
.angelica-settings-close:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

.angelica-content {
  max-width: 1560px;
}

.angelica-workspace {
  display: grid;
  grid-template-columns:
    clamp(280px, var(--ag-workspace-left-width, 40%), min(60%, calc(100% - 446px)))
    26px
    minmax(0, 1fr);
  align-items: start;
  gap: 0;
  min-width: 0;
}

.angelica-workspace-divider {
  position: relative;
  align-self: stretch;
  min-width: 26px;
  cursor: col-resize;
  touch-action: none;
  user-select: none;
  outline: none;
}

.angelica-workspace-divider::before {
  content: '';
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 50%;
  width: 2px;
  border-radius: 999px;
  background: var(--ag-separator);
  transform: translateX(-50%);
  transition:
    background 120ms ease,
    box-shadow 120ms ease;
}

.angelica-workspace-divider:hover::before,
.angelica-workspace-divider.is-dragging::before,
.angelica-workspace-divider:focus-visible::before {
  background: var(--ag-accent);
  box-shadow:
    0 0 0 2px var(--ag-bg),
    0 0 0 3px var(--ag-accent);
}

.angelica-stage {
  min-width: 0;
}

.angelica-overview-rail {
  position: sticky;
  top: 84px;
  align-self: start;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  max-height: calc(100vh - 104px);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: 2px;
  scrollbar-width: thin;
  scrollbar-color: var(--ag-separator) transparent;
}

.angelica-overview-rail.is-modal-open {
  z-index: 60;
}

.angelica-overview-rail::-webkit-scrollbar {
  width: 8px;
}

.angelica-overview-rail::-webkit-scrollbar-thumb {
  border: 2px solid var(--ag-bg);
  border-radius: 999px;
  background: var(--ag-separator);
}

.angelica-overview-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  padding: 0 2px;
}

.angelica-overview-title {
  margin: 3px 0 0;
  color: var(--ag-label);
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.025em;
  line-height: 1.1;
}

.angelica-overview-date {
  flex: 0 0 auto;
  color: var(--ag-label-3);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
}

.angelica-overview-footnote {
  margin: 0 2px;
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.5;
}

.angelica-rail-skeleton {
  min-height: 124px;
}

.angelica-rail-alert {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--ag-label-2);
  font-size: 12px;
}

.ag-rail-basic-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 14px 0 0;
  padding: 0;
}

.ag-rail-basic-item {
  min-width: 0;
  padding: 10px;
  border-radius: 10px;
  background: var(--ag-fill);
}

.ag-rail-basic-item dt {
  margin: 0;
  color: var(--ag-label-3);
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.4;
}

.ag-rail-basic-item dd {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  min-width: 0;
  margin: 3px 0 0;
  color: var(--ag-label);
  line-height: 1.4;
}

.ag-rail-basic-value {
  min-width: 0;
  font-size: 13px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.ag-rail-basic-value.is-empty {
  color: var(--ag-label-3);
  font-weight: 500;
}

/* Health page is now one stage inside the workspace. The old inline rail and
   its 292px column no longer exist, so the health main area takes full width. */
.ag-health {
  grid-template-columns: minmax(0, 1fr);
}

.ag-medical-note,
.ag-more-note {
  margin: 0;
  padding: 11px 14px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 12px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.55;
}

.ag-medical-grid,
.ag-more-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.ag-medical-card {
  min-height: 170px;
}

.ag-medical-description {
  margin: 4px 0 0;
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.55;
}

.ag-medical-empty {
  margin: 18px 0 0;
  color: var(--ag-label-3);
  font-size: 13px;
  line-height: 1.5;
}

.ag-more-card {
  appearance: none;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 13px;
  width: 100%;
  margin: 0;
  padding: 16px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 16px;
  background: var(--ag-card);
  color: var(--ag-label);
  font: inherit;
  text-align: left;
  cursor: pointer;
  box-shadow: var(--ag-card-shadow);
  transition: background 0.2s ease, border-color 0.2s ease;
}

.ag-more-card:hover {
  background: var(--ag-fill);
}

.ag-more-card:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

.ag-more-icon {
  display: inline-grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-size: 17px;
  font-weight: 700;
  line-height: 1;
}

.ag-more-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.ag-more-title {
  font-size: 14px;
  font-weight: 650;
  line-height: 1.3;
}

.ag-more-description {
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.45;
}

.ag-more-arrow {
  color: var(--ag-label-3);
  font-size: 22px;
  line-height: 1;
}

.ag-more-footnote {
  margin: 0;
  padding: 0 2px;
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.6;
}

.ag-more-footnote code {
  padding: 1px 4px;
  border-radius: 5px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;
  font-size: 10.5px;
}

.angelica-scroll.is-settings-open {
  overflow: hidden;
}

.angelica-settings-layer {
  position: fixed;
  inset: 0;
  z-index: 45;
  display: flex;
  justify-content: flex-end;
}

.angelica-settings-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(17, 19, 24, 0.28);
  -webkit-backdrop-filter: blur(2px);
  backdrop-filter: blur(2px);
}

.angelica-settings-drawer {
  position: relative;
  z-index: 1;
  width: min(980px, 100vw);
  height: 100%;
  border-left: 0.5px solid var(--ag-separator);
  background: var(--ag-bg);
  box-shadow: -20px 0 60px rgba(0, 0, 0, 0.18);
}

.angelica-settings-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.angelica-settings-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: 0 0 auto;
  gap: 12px;
  padding: 12px 22px;
  border-bottom: 0.5px solid var(--ag-separator);
  background: var(--ag-topbar-bg);
  -webkit-backdrop-filter: blur(20px);
  backdrop-filter: blur(20px);
}

.angelica-settings-close {
  appearance: none;
  margin: 0;
  padding: 6px 12px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 9px;
  background: var(--ag-card);
  color: var(--ag-label-2);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.angelica-settings-close:hover {
  background: var(--ag-fill);
  color: var(--ag-label);
}

.angelica-settings-panel-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 24px clamp(18px, 3vw, 32px) 48px;
  scrollbar-width: thin;
  scrollbar-color: var(--ag-separator) transparent;
}

.angelica-settings-panel-body::-webkit-scrollbar {
  width: 10px;
}

.angelica-settings-panel-body::-webkit-scrollbar-thumb {
  border: 3px solid var(--ag-bg);
  border-radius: 999px;
  background: var(--ag-separator);
}

@media (max-width: 980px) {
  .angelica-workspace {
    grid-template-columns: minmax(0, 1fr);
    gap: 22px;
  }

  .angelica-workspace-divider {
    display: none;
  }

  .angelica-overview-rail {
    position: static;
    max-height: none;
    overflow: visible;
    padding-right: 0;
  }
}

@media (max-width: 820px) {
  .angelica-topbar .angelica-topbar-inner {
    flex-wrap: wrap;
    gap: 10px 12px;
  }

  .angelica-topbar .angelica-topbar-inner .angelica-nav-tabs {
    order: 3;
    width: 100%;
    margin: 0;
  }
}

@media (max-width: 720px) {
  .ag-medical-grid,
  .ag-more-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 600px) {
  .angelica-topbar .angelica-topbar-inner {
    padding: 10px 14px;
  }

  .angelica-content {
    padding: 16px 14px 32px;
  }

  .angelica-brand-mark {
    width: 30px;
    height: 30px;
    border-radius: 10px;
    font-size: 15px;
  }

  .angelica-brand-name {
    font-size: 18px;
  }

  .angelica-brand-sub {
    display: none;
  }

  .angelica-health-coach-label {
    display: none;
  }

  .angelica-health-coach-button {
    width: 38px;
    padding: 0;
    border-radius: 12px;
  }

  .angelica-profile-name {
    display: none;
  }

  .angelica-profile-button {
    padding: 4px;
  }

  .angelica-profile-dot {
    margin-left: 0;
  }

  .angelica-workspace {
    gap: 16px;
  }

  .angelica-settings-drawer {
    width: 100vw;
  }

  .angelica-settings-bar {
    padding: 12px 16px;
  }

  .angelica-settings-panel-body {
    padding: 16px 14px 32px;
  }

  .ag-rail-basic-grid {
    gap: 8px;
  }
}

/* The stage is only ~60% of the content width inside the 4/6 workspace.
   Keep the existing health and business page internals from switching to
   full-window multi-column layouts inside that narrower stage. */
.angelica-stage .ag-business-grid {
  grid-template-columns: minmax(0, 1fr);
}

@media (min-width: 1000px) {
  .angelica-stage .ag-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* Minimal overview: match English and Chinese card titles, and reveal small
   labels only when the card is opened. */
.ag-rail-card-head .ag-panel-eyebrow {
  margin-bottom: 2px;
  font-size: 17px;
  letter-spacing: 0.06em;
  line-height: 1.25;
}

.ag-rail-card-head .ag-rail-title {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: 17px;
  line-height: 1.25;
}

.ag-rail-head-toggle {
  appearance: none;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.ag-rail-head-toggle:focus-visible {
  outline: none;
  border-radius: 8px;
  box-shadow: var(--ag-focus);
}

.ag-rail-head-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
}

.ag-rail-title-text {
  display: block;
}

.ag-rail-chevron {
  flex: 0 0 auto;
  width: 8px;
  height: 8px;
  margin-top: 8px;
  border-right: 1.5px solid var(--ag-label-3);
  border-bottom: 1.5px solid var(--ag-label-3);
  transform: rotate(45deg);
  transition: transform 0.2s ease;
}

.ag-rail-card.is-details-open .ag-rail-chevron {
  transform: rotate(225deg);
}

.ag-rail-card .ag-rail-date,
.ag-rail-card .ag-rail-review-tag,
.ag-rail-card .ag-rail-note {
  display: none;
}

.ag-rail-card.is-details-open .ag-rail-date {
  display: inline;
}

.ag-rail-card.is-details-open .ag-rail-review-tag {
  display: inline-flex;
}

.ag-rail-card.is-details-open .ag-rail-note {
  display: block;
}

.ag-module-header .ag-module-eyebrow,
.ag-medical-card > .ag-module-eyebrow {
  margin-bottom: 3px;
  font-size: 20px;
  letter-spacing: 0.06em;
  line-height: 1.25;
}

.ag-week-head .ag-panel-eyebrow,
.ag-coverage-card > .ag-panel-eyebrow {
  font-size: 16px;
  letter-spacing: 0.06em;
  line-height: 1.25;
}

.ag-week-title {
  font-size: 16px;
  line-height: 1.25;
}

@media (max-width: 480px) {
  .ag-module-header .ag-module-eyebrow,
  .ag-medical-card > .ag-module-eyebrow {
    font-size: 18px;
  }
}

@media (max-width: 720px) {
  .ag-health-message {
    max-width: 94%;
  }

  .ag-health-message.is-user {
    max-width: 88%;
  }
}

/* Health coach right rail (Angelica-owned, keeps the data view in place). */
.angelica-coach-rail {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 0 0 var(--ag-coach-width, clamp(340px, 27vw, 380px));
  flex-direction: column;
  height: 100%;
  min-width: 0;
  min-height: 0;
  border-left: 0.5px solid var(--ag-separator);
  background: var(--ag-card);
  color: var(--ag-label);
}

.angelica-coach-resizer {
  position: absolute;
  top: 0;
  bottom: 0;
  left: -5px;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 10px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: col-resize;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
}

.angelica-coach-resizer::before {
  content: '';
  width: 3px;
  height: 44px;
  border-radius: 999px;
  background: var(--ag-separator);
  transition:
    background 0.16s ease,
    height 0.16s ease;
}

.angelica-coach-resizer:hover::before,
.angelica-coach-resizer:focus-visible::before,
.angelica-coach-resizer.is-dragging::before {
  height: 64px;
  background: var(--ag-accent);
}

.angelica-coach-resizer:focus-visible {
  outline: none;
}

.angelica-coach-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: 0 0 auto;
  gap: 12px;
  padding: 12px 14px 12px 20px;
  border-bottom: 0.5px solid var(--ag-separator);
}

.angelica-coach-title {
  margin: 0;
  color: var(--ag-label);
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.015em;
  line-height: 1.25;
}

.angelica-coach-actions {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 8px;
}

.angelica-coach-close {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font: inherit;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.angelica-coach-close:hover {
  background: var(--ag-accent-soft);
  color: var(--ag-label);
}

.angelica-coach-close:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

.angelica-coach-tabs {
  display: flex;
  flex: 0 0 auto;
  gap: 2px;
  padding: 0 14px;
  border-bottom: 0.5px solid var(--ag-separator);
}

.angelica-coach-tab {
  appearance: none;
  margin: 0;
  padding: 9px 10px 8px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--ag-label-2);
  font: inherit;
  font-size: 12.5px;
  font-weight: 550;
  cursor: pointer;
  transition: color 0.2s ease, border-color 0.2s ease;
}

.angelica-coach-tab:hover {
  color: var(--ag-label);
}

.angelica-coach-tab.is-active {
  color: var(--ag-label);
  border-bottom-color: var(--ag-accent);
}

.angelica-coach-tab:focus-visible {
  outline: none;
  border-radius: 4px;
  box-shadow: var(--ag-focus);
}

.angelica-coach-tabpanel {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.angelica-coach-history-hint {
  margin: 0 0 10px;
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.5;
}

.angelica-coach-history {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.angelica-coach-history-item {
  appearance: none;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  width: 100%;
  margin: 0;
  padding: 10px 12px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 10px;
  background: transparent;
  color: var(--ag-label);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.angelica-coach-history-item:hover {
  background: var(--ag-fill);
}

.angelica-coach-history-item.is-active {
  background: var(--ag-accent-soft);
  border-color: transparent;
}

.angelica-coach-history-item:disabled {
  opacity: 0.55;
  cursor: default;
}

.angelica-coach-history-item:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

.angelica-coach-history-title {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.35;
}

.angelica-coach-history-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.3;
}

.angelica-coach-history-current,
.angelica-coach-history-running {
  border-radius: 999px;
  padding: 1px 6px;
  font-size: 10.5px;
  line-height: 1.35;
}

.angelica-coach-history-current {
  background: var(--ag-card);
  color: var(--ag-accent-strong);
}

.angelica-coach-history-running {
  background: var(--ag-fill);
  color: var(--ag-label-2);
}

.angelica-coach-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 18px 20px 20px;
  scrollbar-width: thin;
  scrollbar-color: var(--ag-separator) transparent;
}

.angelica-coach-body::-webkit-scrollbar {
  width: 8px;
}

.angelica-coach-body::-webkit-scrollbar-thumb {
  border: 2px solid var(--ag-card);
  border-radius: 999px;
  background: var(--ag-separator);
}

.angelica-coach-body::-webkit-scrollbar-track {
  background: transparent;
}

.angelica-coach-footer {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 10px;
  padding: 14px 20px 16px;
  border-top: 0.5px solid var(--ag-separator);
}

.angelica-coach-approval {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  max-height: min(48vh, 380px);
  overflow-y: auto;
  padding: 12px;
  border: 0.5px solid var(--ag-warn);
  border-radius: 14px;
  background: var(--ag-warn-soft);
  color: var(--ag-label);
  scrollbar-width: thin;
  scrollbar-color: var(--ag-separator) transparent;
}

.angelica-coach-approval-head {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--ag-warn);
  font-size: 12px;
  font-weight: 650;
  line-height: 1.4;
}

.angelica-coach-approval-dot {
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--ag-warn);
}

.angelica-coach-approval-reason {
  margin: 0;
  color: var(--ag-label);
  font-size: 12.5px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.angelica-coach-approval-note {
  margin: 0;
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.45;
}

.angelica-coach-approval-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 2px;
}

.angelica-coach-approval-actions button {
  appearance: none;
  min-width: 72px;
  height: 34px;
  margin: 0;
  padding: 0 12px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 9px;
  background: var(--ag-card);
  color: var(--ag-label);
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, opacity 0.2s ease;
}

.angelica-coach-approval-actions button:hover:not(:disabled) {
  background: var(--ag-fill);
}

.angelica-coach-approval-actions button:disabled {
  opacity: 0.55;
  cursor: default;
}

.angelica-coach-approval-actions button:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

.angelica-coach-approval-actions .angelica-coach-approval-allow {
  border-color: transparent;
  background: var(--ag-accent);
  color: var(--ag-bg);
}

.angelica-coach-approval-actions .angelica-coach-approval-allow:hover:not(:disabled) {
  background: var(--ag-accent-strong);
}

.angelica-coach-approval-actions .angelica-coach-approval-reject:hover:not(:disabled) {
  background: var(--ag-error-soft);
  color: var(--ag-error);
}

.angelica-coach-approval-error {
  margin: 0;
  color: var(--ag-error);
  font-size: 12px;
  line-height: 1.45;
}

/* Health goals */
.ag-goal-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.ag-goal-card-head {
  align-items: flex-start;
}

.ag-goal-card-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 6px;
  margin-left: auto;
}

.ag-goal-card-actions .ag-text-button {
  padding: 5px 6px;
}

.ag-goal-delete {
  color: var(--ag-error);
}

.ag-goal-delete:hover:not(:disabled) {
  background: var(--ag-error-soft);
  color: var(--ag-error);
}

.ag-goal-card-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ag-goal-target {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--ag-fill);
}

.ag-goal-target-main {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
}

.ag-goal-line-label {
  color: var(--ag-label-2);
  font-size: 11.5px;
  font-weight: 600;
}

.ag-goal-target-value {
  color: var(--ag-label);
  font-size: 20px;
  font-weight: 650;
  letter-spacing: -0.02em;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.ag-goal-target-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.5;
}

.ag-goal-notes {
  margin: 0;
  color: var(--ag-label-2);
  font-size: 12.5px;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.ag-goal-progress {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ag-goal-progress-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.ag-goal-coverage {
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.45;
}

.ag-goal-message {
  margin: 0;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.5;
}

.ag-goal-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
  gap: 8px;
}

.ag-goal-stats > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 9px 11px;
  border-radius: 11px;
  background: var(--ag-fill);
}

.ag-goal-stats span {
  color: var(--ag-label-2);
  font-size: 11px;
}

.ag-goal-stats strong {
  color: var(--ag-label);
  font-size: 18px;
  font-weight: 650;
  line-height: 1.2;
}

.ag-goal-current {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 14px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 12px;
  background: var(--ag-card);
}

.ag-goal-current-copy {
  display: flex;
  flex: 1 1 220px;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ag-goal-current-copy .ag-module-eyebrow {
  margin-bottom: 0;
}

.ag-goal-current-copy strong {
  color: var(--ag-label);
  font-size: 14px;
  font-weight: 650;
  line-height: 1.35;
}

.ag-goal-current-meta {
  color: var(--ag-label-3);
  font-size: 11.5px;
}

.ag-goal-current-value {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ag-goal-current-value span {
  color: var(--ag-label-2);
  font-size: 11px;
}

.ag-goal-current-value strong {
  color: var(--ag-label);
  font-size: 18px;
  font-weight: 650;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.ag-goal-upcoming-note {
  margin: 0;
  color: var(--ag-label-3);
  font-size: 11.5px;
}

.ag-goal-periods {
  display: flex;
  align-items: stretch;
  flex-wrap: wrap;
  gap: 6px;
}

.ag-goal-period {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 10px;
  background: var(--ag-card);
  color: var(--ag-label-2);
  font-size: 11px;
  line-height: 1.4;
}

.ag-goal-period strong {
  color: inherit;
  font-weight: 650;
}

.ag-goal-period--met {
  border-color: transparent;
  background: var(--ag-success-soft);
  color: var(--ag-success);
}

.ag-goal-period--not_met {
  border-color: transparent;
  background: var(--ag-error-soft);
  color: var(--ag-error);
}

.ag-goal-period--insufficient {
  border-color: transparent;
  background: var(--ag-warn-soft);
  color: var(--ag-warn);
}

.ag-goal-period--in_progress {
  border-color: transparent;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
}

.ag-goal-period--no_data,
.ag-goal-period--upcoming {
  background: var(--ag-fill);
}

.ag-goal-periods-more {
  align-self: center;
  color: var(--ag-label-3);
  font-size: 11px;
}

.ag-goal-pill--info {
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
}

.ag-goal-pill--success {
  background: var(--ag-success-soft);
  color: var(--ag-success);
}

.ag-goal-pill--warn {
  background: var(--ag-warn-soft);
  color: var(--ag-warn);
}

.ag-goal-pill--danger {
  background: var(--ag-error-soft);
  color: var(--ag-error);
}

.ag-goal-pill--muted {
  background: var(--ag-fill);
  color: var(--ag-label-2);
}

.ag-goals-hint {
  max-width: 980px;
  margin: -6px 0 0;
}

@media (max-width: 600px) {
  .ag-goal-card-actions {
    justify-content: flex-start;
    margin-left: 0;
  }
}

.angelica-root.is-coach-compact .angelica-workspace {
  grid-template-columns: minmax(0, 1fr);
}

.angelica-root.is-coach-compact .angelica-workspace-divider {
  display: none;
}

.angelica-root.is-coach-compact .angelica-overview-rail {
  display: none;
}

.angelica-root.is-coach-tight .angelica-topbar .angelica-topbar-inner {
  flex-wrap: wrap;
  gap: 10px 12px;
}

.angelica-root.is-coach-tight .angelica-topbar .angelica-topbar-inner .angelica-nav-tabs {
  order: 3;
  width: 100%;
  margin: 0;
}

@media (max-width: 1279px) {
  .angelica-coach-rail {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 20;
    width: var(--ag-coach-width, min(400px, 100%));
    max-width: 100%;
    height: auto;
    flex: none;
    box-shadow: -20px 0 60px rgba(0, 0, 0, 0.18);
  }
}

@media (max-width: 600px) {
  .angelica-coach-rail {
    width: 100%;
    border-left: none;
    box-shadow: none;
  }

  .angelica-coach-resizer {
    display: none;
  }

  .angelica-coach-head {
    padding: 12px 12px 12px 14px;
  }

  .angelica-coach-body {
    padding: 16px 14px 18px;
  }

  .angelica-coach-footer {
    padding: 12px 14px 14px;
  }
}

/* DSH session-header entry (UI-5A) and Angelica tool-result rows (UI-5B). */
.ag-dsh-session-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-family: inherit;
}

.ag-dsh-session-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.28));
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, inherit);
  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}

.ag-dsh-session-action:hover:not(:disabled) {
  border-color: var(--dsw-alias-border-l3, rgba(128, 128, 128, 0.4));
  background: var(--dsw-alias-button-floating-hover, rgba(128, 128, 128, 0.12));
  color: var(--dsw-alias-label-primary, inherit);
}

.ag-dsh-session-action:active:not(:disabled) {
  background: var(--dsw-alias-button-floating-fill, rgba(128, 128, 128, 0.18));
}

.ag-dsh-session-action:focus-visible {
  outline: 2px solid var(--dsw-alias-label-secondary, currentColor);
  outline-offset: 2px;
}

.ag-dsh-session-action:disabled {
  opacity: 0.6;
  cursor: default;
}

.ag-dsh-session-action > svg {
  flex: none;
}

.ag-dsh-session-feedback {
  max-width: 220px;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 10.5px;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-dsh-session-feedback.is-success {
  color: var(--dsw-alias-state-success-primary, #2e7d32);
}

.ag-dsh-session-feedback.is-error {
  color: var(--dsw-alias-state-error-primary, #c62828);
}

.ag-dsh-sync-glyph.is-spinning {
  animation: ag-dsh-spin 900ms linear infinite;
}

@keyframes ag-dsh-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ag-dsh-sync-glyph.is-spinning {
    animation: none;
  }
}

@media (max-width: 860px) {
  .ag-dsh-session-actions {
    gap: 4px;
  }

  .ag-dsh-session-action {
    width: 26px;
    padding: 0;
  }

  .ag-dsh-session-action > span {
    display: none;
  }

  .ag-dsh-session-feedback {
    max-width: 130px;
  }
}

.ag-dsh-tool {
  box-sizing: border-box;
  width: 100%;
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.25));
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-primary, inherit);
  font-family: inherit;
  font-size: 12px;
  line-height: 1.45;
}

.ag-dsh-tool-running {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
}

.ag-dsh-tool-summary {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 7px 10px;
  list-style: none;
  cursor: pointer;
  user-select: none;
}

.ag-dsh-tool-summary::-webkit-details-marker {
  display: none;
}

.ag-dsh-tool-summary::marker {
  content: '';
}

.ag-dsh-tool-summary:hover {
  background: var(--dsw-alias-button-floating-hover, rgba(128, 128, 128, 0.1));
}

.ag-dsh-tool-summary:focus-visible {
  outline: 2px solid var(--dsw-alias-label-secondary, currentColor);
  outline-offset: -2px;
}

.ag-dsh-tool-glyph {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  color: var(--dsw-alias-label-secondary, inherit);
}

.ag-dsh-tool-title {
  flex: none;
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.ag-dsh-tool-brief {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-dsh-tool-state {
  flex: none;
  padding: 1px 6px;
  border: 1px solid currentColor;
  border-radius: 999px;
  font-size: 10px;
  line-height: 1.35;
  white-space: nowrap;
}

.ag-dsh-tool-state.is-ok {
  color: var(--dsw-alias-state-success-primary, #2e7d32);
}

.ag-dsh-tool-state.is-error {
  color: var(--dsw-alias-state-error-primary, #c62828);
}

.ag-dsh-tool-state.is-running {
  color: var(--dsw-alias-state-warn-label, #b26a00);
}

.ag-dsh-tool-state.is-neutral {
  color: var(--dsw-alias-label-caption, #888888);
}

.ag-dsh-tool-chevron {
  flex: none;
  color: var(--dsw-alias-label-caption, inherit);
  transition: transform 150ms ease;
}

.ag-dsh-tool[open] > .ag-dsh-tool-summary .ag-dsh-tool-chevron {
  transform: rotate(90deg);
}

.ag-dsh-tool-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 10px;
  border-top: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, 0.18));
  overflow-wrap: anywhere;
}

.ag-dsh-tool-error,
.ag-dsh-tool-text {
  max-height: 320px;
  margin: 0;
  padding: 8px;
  overflow: auto;
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-markdown-code-block, rgba(128, 128, 128, 0.08));
  color: var(--dsw-alias-label-primary, inherit);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;
  font-size: 11px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}

.ag-dsh-tool-error {
  color: var(--dsw-alias-state-error-primary, #c62828);
}

.ag-dsh-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.ag-dsh-section-title {
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 11px;
  font-weight: 600;
}

.ag-dsh-tool-context {
  color: var(--dsw-alias-label-caption, inherit);
  font-size: 10.5px;
}

.ag-dsh-stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(105px, 1fr));
  gap: 6px;
}

.ag-dsh-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 6px 8px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, 0.18));
  border-radius: var(--dsw-radius-sm, 8px);
}

.ag-dsh-stat-label {
  color: var(--dsw-alias-label-caption, inherit);
  font-size: 10px;
}

.ag-dsh-stat-value {
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.ag-dsh-table-wrap {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, 0.18));
  border-radius: var(--dsw-radius-sm, 8px);
}

.ag-dsh-table {
  width: 100%;
  border-collapse: collapse;
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 11px;
}

.ag-dsh-table th {
  padding: 5px 8px;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, 0.18));
  background: var(--dsw-alias-markdown-code-block, rgba(128, 128, 128, 0.06));
  color: var(--dsw-alias-label-secondary, inherit);
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}

.ag-dsh-table td {
  padding: 5px 8px;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, 0.18));
  color: var(--dsw-alias-label-primary, inherit);
  vertical-align: top;
  overflow-wrap: anywhere;
}

.ag-dsh-table tbody tr:last-child td {
  border-bottom: none;
}

.ag-dsh-table-note {
  color: var(--dsw-alias-label-caption, inherit);
  font-size: 10px;
}

.ag-dsh-kv {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin: 0;
}

.ag-dsh-kv-row {
  display: grid;
  grid-template-columns: minmax(80px, max-content) minmax(0, 1fr);
  gap: 8px;
  align-items: baseline;
}

.ag-dsh-kv-row dt {
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 10.5px;
}

.ag-dsh-kv-row dd {
  min-width: 0;
  margin: 0;
  color: var(--dsw-alias-label-primary, inherit);
  overflow-wrap: anywhere;
}

.ag-dsh-structured {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.ag-dsh-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.ag-dsh-field-label {
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 11px;
  font-weight: 600;
}

.ag-dsh-inline-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.ag-dsh-chip {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  padding: 1px 6px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, 0.18));
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 10.5px;
  overflow-wrap: anywhere;
}

.ag-dsh-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.ag-dsh-nested-item {
  min-width: 0;
  padding-left: 8px;
  border-left: 2px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, 0.18));
}

.ag-dsh-scalar {
  color: var(--dsw-alias-label-primary, inherit);
  overflow-wrap: anywhere;
}

.ag-dsh-empty {
  color: var(--dsw-alias-label-caption, inherit);
  font-size: 11px;
}

.ag-dsh-goal-card {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
  padding: 8px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(128, 128, 128, 0.18));
  border-radius: var(--dsw-radius-sm, 8px);
  background: var(--dsw-alias-bg-base, transparent);
}

.ag-dsh-goal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.ag-dsh-goal-title-row {
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}

.ag-dsh-goal-title {
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 12.5px;
}

.ag-dsh-goal-id {
  color: var(--dsw-alias-label-caption, inherit);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

.ag-dsh-pill {
  flex: none;
  padding: 1px 7px;
  border: 1px solid currentColor;
  border-radius: 999px;
  font-size: 10px;
  line-height: 1.35;
  white-space: nowrap;
}

.ag-dsh-pill.is-success {
  color: var(--dsw-alias-state-success-primary, #2e7d32);
}

.ag-dsh-pill.is-warn {
  color: var(--dsw-alias-state-warn-label, #b26a00);
}

.ag-dsh-pill.is-muted {
  color: var(--dsw-alias-label-caption, #888888);
}

.ag-dsh-pill.is-active {
  color: var(--dsw-alias-label-primary, inherit);
}

.ag-dsh-goal-target {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px;
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 11px;
}

.ag-dsh-goal-comparator {
  color: var(--dsw-alias-label-primary, inherit);
  font-weight: 600;
}

.ag-dsh-goal-period {
  color: var(--dsw-alias-label-caption, inherit);
  font-size: 10.5px;
}

.ag-dsh-goal-meta {
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 10.5px;
}

.ag-dsh-goal-progress {
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 11px;
  font-weight: 500;
}

.ag-dsh-goal-message {
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 10.5px;
  white-space: pre-wrap;
}

.ag-dsh-goal-details {
  margin-top: 2px;
}

.ag-dsh-goal-details > summary {
  margin-bottom: 4px;
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 10.5px;
  cursor: pointer;
}

@media (max-width: 560px) {
  .ag-dsh-tool-state {
    display: none;
  }

  .ag-dsh-tool-summary {
    gap: 4px;
  }
}

.ag-dsh-settings {
  box-sizing: border-box;
  width: 100%;
  max-width: 760px;
  margin: 0 auto;
  padding: 8px 0 32px;
  color: var(--dsw-alias-label-primary, #1f2937);
  font-size: 13px;
  line-height: 1.55;
}

.ag-dsh-settings *,
.ag-dsh-settings *::before,
.ag-dsh-settings *::after {
  box-sizing: border-box;
}

.ag-dsh-settings h2,
.ag-dsh-settings h3,
.ag-dsh-settings p,
.ag-dsh-settings ul,
.ag-dsh-settings dl,
.ag-dsh-settings dd {
  margin: 0;
}

.ag-dsh-settings ul {
  padding-left: 20px;
}

.ag-dsh-settings__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.ag-dsh-settings__heading {
  min-width: 0;
  flex: 1;
}

.ag-dsh-settings__eyebrow {
  display: block;
  margin-bottom: 4px;
  color: var(--dsw-alias-brand-primary-new-colorprimary-new-color, #2563eb);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.ag-dsh-settings__title {
  font-size: 20px;
  font-weight: 650;
  line-height: 1.35;
  color: var(--dsw-alias-label-primary, #1f2937);
}

.ag-dsh-settings__subtitle {
  margin-top: 4px;
  color: var(--dsw-alias-label-secondary, #6b7280);
  font-size: 12.5px;
}

.ag-dsh-settings__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-secondary, #6b7280));
  font-size: 11.5px;
}

.ag-dsh-settings__dirty-pill {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--dsw-alias-border-l2, rgba(100, 116, 139, 0.28));
  border-radius: 999px;
  padding: 1px 8px;
  color: var(--dsw-alias-brand-primary-new-colorprimary-new-color, #2563eb);
  background: var(--dsw-alias-bg-layer-2, rgba(148, 163, 184, 0.12));
  font-size: 11px;
  line-height: 1.6;
}

.ag-dsh-settings__header-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  flex: 0 0 auto;
}

.ag-dsh-settings__button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 30px;
  padding: 5px 11px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(100, 116, 139, 0.32));
  border-radius: var(--dsw-radius-md, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary, #1f2937);
  font: inherit;
  font-size: 12px;
  font-weight: 550;
  line-height: 1.3;
  cursor: pointer;
  transition:
    background-color 120ms ease,
    border-color 120ms ease,
    opacity 120ms ease;
}

.ag-dsh-settings__button:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(148, 163, 184, 0.14));
}

.ag-dsh-settings__button:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary-new-colorprimary-new-color, #2563eb);
  outline-offset: 2px;
}

.ag-dsh-settings__button:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.ag-dsh-settings__button.is-primary {
  border-color: var(--dsw-alias-button-primary-fill, #2563eb);
  background: var(--dsw-alias-button-primary-fill, #2563eb);
  color: var(--dsw-alias-label-primary-foreground, #ffffff);
}

.ag-dsh-settings__button.is-primary:hover:not(:disabled) {
  background: var(--dsw-alias-button-primary-fill, #2563eb);
  opacity: 0.9;
}

.ag-dsh-settings__banner {
  margin-bottom: 12px;
  padding: 9px 12px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(100, 116, 139, 0.3));
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-2, rgba(148, 163, 184, 0.1));
  color: var(--dsw-alias-label-primary, #1f2937);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.ag-dsh-settings__banner.is-success {
  border-color: var(--dsw-alias-state-success, #16a34a);
}

.ag-dsh-settings__banner.is-warning {
  border-color: var(--dsw-alias-state-warn, #d97706);
}

.ag-dsh-settings__banner.is-error {
  border-color: var(--dsw-alias-state-error, #dc2626);
}

.ag-dsh-settings__confirm {
  margin-bottom: 12px;
  padding: 14px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(100, 116, 139, 0.4));
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-bg-layer-2, rgba(148, 163, 184, 0.1));
}

.ag-dsh-settings__confirm-title {
  font-size: 13px;
  font-weight: 650;
}

.ag-dsh-settings__confirm-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 10px 0;
}

.ag-dsh-settings__confirm-change,
.ag-dsh-settings__confirm-detail {
  display: block;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.ag-dsh-settings__confirm-change {
  color: var(--dsw-alias-label-primary, #1f2937);
}

.ag-dsh-settings__confirm-detail {
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary, #6b7280);
}

.ag-dsh-settings__confirm-note {
  color: var(--dsw-alias-label-secondary, #6b7280);
  font-size: 11.5px;
}

.ag-dsh-settings__confirm-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.ag-dsh-settings__group {
  margin-top: 12px;
  padding: 14px 16px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(100, 116, 139, 0.26));
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-bg-layer-1, rgba(148, 163, 184, 0.05));
}

.ag-dsh-settings__group-head {
  margin-bottom: 4px;
}

.ag-dsh-settings__group-title {
  font-size: 13.5px;
  font-weight: 650;
  color: var(--dsw-alias-label-primary, #1f2937);
}

.ag-dsh-settings__group-desc {
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary, #6b7280);
  font-size: 11.5px;
}

.ag-dsh-settings__row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  padding: 12px 0;
}

.ag-dsh-settings__row + .ag-dsh-settings__row {
  border-top: 1px solid var(--dsw-alias-border-l2, rgba(100, 116, 139, 0.16));
}

.ag-dsh-settings__row-copy {
  flex: 1;
  min-width: 0;
}

.ag-dsh-settings__row-side {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex: 0 0 auto;
  max-width: 55%;
  text-align: right;
}

.ag-dsh-settings__label {
  display: block;
  color: var(--dsw-alias-label-primary, #1f2937);
  font-size: 12.5px;
  font-weight: 600;
}

.ag-dsh-settings__hint {
  display: block;
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary, #6b7280);
  font-size: 11.5px;
  overflow-wrap: anywhere;
}

.ag-dsh-settings__value {
  color: var(--dsw-alias-label-secondary, #6b7280);
  font-size: 11.5px;
  overflow-wrap: anywhere;
}

.ag-dsh-settings__value-sub {
  margin-left: 7px;
  color: var(--dsw-alias-label-caption, var(--dsw-alias-label-secondary, #6b7280));
}

.ag-dsh-settings__switch {
  appearance: none;
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 40px;
  height: 24px;
  padding: 2px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(100, 116, 139, 0.35));
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2, rgba(148, 163, 184, 0.22));
  cursor: pointer;
  transition:
    background-color 140ms ease,
    border-color 140ms ease,
    opacity 140ms ease;
}

.ag-dsh-settings__switch[aria-checked="true"] {
  border-color: var(--dsw-alias-button-primary-fill, #2563eb);
  background: var(--dsw-alias-button-primary-fill, #2563eb);
}

.ag-dsh-settings__switch:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary-new-colorprimary-new-color, #2563eb);
  outline-offset: 2px;
}

.ag-dsh-settings__switch:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.ag-dsh-settings__switch-thumb {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: var(--dsw-alias-label-primary-foreground, #ffffff);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.28);
  transition: transform 140ms ease;
}

.ag-dsh-settings__switch[aria-checked="true"] .ag-dsh-settings__switch-thumb {
  transform: translateX(16px);
}

.ag-dsh-settings__kv {
  display: flex;
  flex-direction: column;
}

.ag-dsh-settings__kv-row {
  display: grid;
  grid-template-columns: 128px minmax(0, 1fr);
  gap: 12px;
  padding: 8px 0;
}

.ag-dsh-settings__kv-row + .ag-dsh-settings__kv-row {
  border-top: 1px solid var(--dsw-alias-border-l2, rgba(100, 116, 139, 0.14));
}

.ag-dsh-settings__kv-row dt {
  color: var(--dsw-alias-label-secondary, #6b7280);
  font-size: 11.5px;
}

.ag-dsh-settings__kv-row dd {
  min-width: 0;
  color: var(--dsw-alias-label-primary, #1f2937);
  font-size: 11.5px;
  overflow-wrap: anywhere;
}

.ag-dsh-settings__mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  word-break: break-all;
}

.ag-dsh-settings__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--dsw-alias-border-l2, rgba(100, 116, 139, 0.2));
}

.ag-dsh-settings__footer-copy {
  min-width: 0;
  flex: 1;
}

.ag-dsh-settings__footer-note {
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary, #6b7280);
  font-size: 11px;
}

.ag-dsh-settings__skeleton-line {
  height: 10px;
  margin-bottom: 10px;
  border-radius: 6px;
  background: var(--dsw-alias-bg-layer-2, rgba(148, 163, 184, 0.16));
}

.ag-dsh-settings__skeleton-line--eyebrow {
  width: 72px;
  height: 7px;
}

.ag-dsh-settings__skeleton-line--title {
  width: 220px;
  height: 20px;
}

.ag-dsh-settings__skeleton-line--short {
  width: 42%;
}

.ag-dsh-settings__skeleton-card {
  height: 104px;
  margin-top: 14px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(100, 116, 139, 0.16));
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-bg-layer-1, rgba(148, 163, 184, 0.05));
}

@media (max-width: 640px) {
  .ag-dsh-settings__header {
    flex-direction: column;
  }

  .ag-dsh-settings__header-actions {
    width: 100%;
    justify-content: flex-start;
  }

  .ag-dsh-settings__row {
    gap: 12px;
  }

  .ag-dsh-settings__row-side {
    max-width: 50%;
  }

  .ag-dsh-settings__kv-row {
    grid-template-columns: 1fr;
    gap: 2px;
  }

  .ag-dsh-settings__footer {
    flex-direction: column;
    align-items: flex-start;
  }
}

/* Health hub */
.ag-health-hub {
  display: block;
  min-width: 0;
  container-type: inline-size;
  container-name: health-hub;
}

.ag-health-hub .ag-health {
  display: block;
}

.ag-health-hub .ag-health-main {
  gap: 18px;
}

.ag-health-hub .ag-health-head {
  align-items: flex-end;
  padding: 0 2px;
}

.ag-health-hub .ag-health-title {
  font-size: clamp(30px, 3.3vw, 38px);
}

.ag-health-hub-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 2px;
}

.ag-health-cards {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}

@container health-hub (min-width: 600px) {
  .ag-health-cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.ag-health-card-slot {
  display: flex;
  min-width: 0;
  border-radius: 20px;
  transition: opacity 120ms ease;
}

.ag-health-card-slot > .ag-health-card {
  flex: 1 1 auto;
  width: 100%;
}

.ag-health-card-slot.is-dragging {
  opacity: 0.5;
}

.ag-health-card-slot.is-drop-target .ag-health-card {
  outline: 2px solid var(--ag-accent);
  outline-offset: 2px;
}

.ag-health-card {
  display: flex;
  flex-direction: column;
  padding: 20px 22px 22px;
}

.ag-health-card .ag-module-header {
  margin-bottom: 14px;
}

.ag-health-card .ag-module-heading {
  flex: 1 1 170px;
}

.ag-health-card .ag-module-title {
  font-size: 22px;
  letter-spacing: -0.02em;
}

.ag-health-card .ag-module-caption {
  margin-top: 4px;
  font-size: 12px;
}

.ag-health-source .ag-segmented-button {
  padding: 5px 9px;
  font-size: 11px;
}

.ag-health-card-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.ag-health-metric-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ag-health-metric {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 12px 12px 10px;
  border-radius: 14px;
  background: var(--ag-fill);
}

.ag-health-metric-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.ag-health-metric-label {
  color: var(--ag-label-2);
  font-size: 12px;
}

.ag-health-metric-meta {
  color: var(--ag-label-3);
  font-size: 10.5px;
  white-space: nowrap;
}

.ag-health-metric-value {
  color: var(--ag-label);
  font-size: 22px;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.025em;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.ag-health-metric-placeholder {
  display: flex;
  align-items: center;
  min-height: 74px;
  color: var(--ag-label-3);
  font-size: 12px;
  line-height: 1.55;
}

.ag-health-metric-foot {
  display: flex;
  justify-content: space-between;
  color: var(--ag-label-3);
  font-size: 10.5px;
}

.ag-health-spark {
  display: block;
  width: 100%;
  height: 56px;
  margin: 2px 0;
  overflow: visible;
}

.ag-health-spark-grid {
  stroke: var(--ag-separator);
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}

.ag-health-spark-line {
  fill: none;
  stroke: var(--ag-accent-strong);
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ag-health-spark-area {
  fill: var(--ag-accent-soft);
  opacity: 0.55;
}

.ag-health-spark-point {
  fill: var(--ag-accent-strong);
}

.ag-health-stage-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 12px;
  border-radius: 14px;
  background: var(--ag-fill);
}

.ag-health-stage-chart {
  display: block;
  width: 100%;
  height: auto;
  max-height: 190px;
}

.ag-health-stage-chart text {
  fill: var(--ag-label-3);
  font-size: 10px;
}

.ag-health-stage--core {
  fill: var(--ag-accent);
}

.ag-health-stage--deep {
  fill: var(--ag-accent-strong);
}

.ag-health-stage--rem {
  fill: var(--ag-success);
}

.ag-health-stage--awake {
  fill: var(--ag-label-3);
}

.ag-health-stage-legend {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ag-health-stage-legend li {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--ag-label-2);
  font-size: 11px;
  line-height: 1.45;
}

.ag-health-stage-legend strong {
  margin-left: auto;
  color: var(--ag-label);
  font-size: 10.5px;
  font-weight: 600;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.ag-health-stage-dot {
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.ag-health-stage-dot--core {
  background: var(--ag-accent);
}

.ag-health-stage-dot--deep {
  background: var(--ag-accent-strong);
}

.ag-health-stage-dot--rem {
  background: var(--ag-success);
}

.ag-health-stage-dot--awake {
  background: var(--ag-label-3);
}

.ag-health-note {
  margin: 0;
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.55;
}

.ag-health-hub-note {
  padding: 0 2px;
}

.ag-health-empty-note {
  padding: 10px 0;
  color: var(--ag-label-3);
  font-size: 12px;
  line-height: 1.55;
}

.ag-selftest-latest {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.ag-selftest-latest-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 10px 11px;
  border-radius: 12px;
  background: var(--ag-fill);
}

.ag-selftest-latest-label {
  color: var(--ag-label-2);
  font-size: 11px;
}

.ag-selftest-latest-value {
  color: var(--ag-label);
  font-size: 15px;
  font-weight: 650;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.ag-selftest-latest-time {
  color: var(--ag-label-3);
  font-size: 10px;
}

.ag-selftest-latest-item--bmi {
  grid-column: 1 / -1;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
}

.ag-selftest-latest-item--bmi .ag-selftest-latest-time {
  flex-basis: 100%;
}

.ag-selftest-list-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  color: var(--ag-label-3);
  font-size: 11px;
}

.ag-selftest-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 280px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.ag-selftest-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--ag-fill);
}

.ag-selftest-row-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ag-selftest-row-top {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
}

.ag-selftest-row-label {
  color: var(--ag-label-2);
  font-size: 11px;
}

.ag-selftest-row-value {
  color: var(--ag-label);
  font-size: 13px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.ag-selftest-row-time {
  color: var(--ag-label-3);
  font-size: 10px;
}

.ag-selftest-row-notes {
  color: var(--ag-label-2);
  font-size: 11px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.ag-selftest-row-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  padding-top: 1px;
}

.ag-selftest-row-actions .ag-text-button {
  font-size: 11px;
}

.ag-selftest-delete {
  color: var(--ag-error);
}

.ag-health-medical-empty {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-height: 116px;
  padding: 14px;
  border: 1px dashed var(--ag-separator);
  border-radius: 14px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.55;
}

.ag-health-medical-empty strong {
  display: block;
  color: var(--ag-label);
  font-size: 13px;
  font-weight: 650;
}

.ag-health-medical-empty p {
  margin: 4px 0 0;
}

.ag-health-medical-mark {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-size: 18px;
  font-weight: 600;
}

.ag-form-error .ag-text-button {
  margin-left: 8px;
}

@media (max-width: 720px) {
  .ag-health-hub .ag-health-head {
    align-items: flex-start;
  }

  .ag-health-card {
    padding: 18px;
  }

  .ag-health-metric-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-selftest-latest {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-selftest-row {
    flex-direction: column;
  }
}

/* All Data global summary */
.ag-data-globals {
  margin-bottom: 18px;
}

.ag-data-global-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.ag-data-global-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--ag-fill);
}

.ag-data-global-label {
  color: var(--ag-label-2);
  font-size: 11px;
}

.ag-data-global-value {
  color: var(--ag-label);
  font-size: 22px;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}

.ag-data-global-hint {
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.4;
}

.ag-data-global-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 16px;
  margin-top: 10px;
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.5;
}

@media (max-width: 760px) {
  .ag-data-global-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 460px) {
  .ag-data-global-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* PHA overview, reference sources and health memory */
.ag-pha-page,
.ag-pha-sources-page,
.ag-pha-memory-page {
  padding-bottom: 12px;
}

.ag-pha-hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 22px;
  align-items: center;
  padding: 22px 24px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 22px;
  background: linear-gradient(135deg, #ffffff 0%, #edf1f8 100%);
  box-shadow: var(--ag-card-shadow);
}

.ag-pha-hero-title {
  margin: 5px 0 7px;
  color: var(--ag-label);
  font-size: 24px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.03em;
}

.ag-pha-hero-text {
  max-width: 56ch;
  margin: 0;
  color: var(--ag-label-2);
  font-size: 13px;
  line-height: 1.65;
}

.ag-pha-ask {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 12px;
  border: 0.5px solid rgba(255, 255, 255, 0.9);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.82);
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.03);
}

.ag-pha-ask-label {
  color: var(--ag-label-2);
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.4;
}

.ag-pha-ask-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.ag-pha-ask-input {
  flex: 1 1 auto;
}

.ag-pha-ask .ag-form-error {
  margin: 0;
}

body[data-ds-dark-theme] .ag-pha-hero {
  background: linear-gradient(135deg, var(--ag-card) 0%, rgba(143, 167, 206, 0.16) 100%);
}

body[data-ds-dark-theme] .ag-pha-ask {
  border-color: var(--ag-separator);
  background: rgba(255, 255, 255, 0.055);
}

.ag-pha-journey-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.ag-pha-journey {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 15px 16px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 18px;
  background: var(--ag-card);
  color: var(--ag-label);
  text-align: left;
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.035);
  cursor: pointer;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}

.ag-pha-journey:hover:not(:disabled) {
  border-color: rgba(90, 118, 166, 0.45);
  box-shadow: 0 6px 18px rgba(90, 118, 166, 0.13);
  transform: translateY(-1px);
}

.ag-pha-journey:focus-visible,
.ag-pha-source-link:focus-visible,
.ag-pha-citation-link:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

.ag-pha-journey:disabled {
  cursor: default;
  opacity: 0.55;
}

.ag-pha-journey-glyph {
  display: inline-flex;
  flex: 0 0 38px;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-size: 17px;
  font-weight: 700;
}

.ag-pha-journey-copy {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.ag-pha-journey-title {
  color: var(--ag-label);
  font-size: 14.5px;
  font-weight: 650;
  line-height: 1.3;
}

.ag-pha-journey-caption {
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.45;
}

.ag-pha-journey-arrow {
  flex: 0 0 auto;
  color: var(--ag-label-3);
  font-size: 17px;
  line-height: 1;
}

.ag-pha-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
  align-items: stretch;
}

.ag-pha-status-card {
  grid-column: 1 / -1;
}

.ag-pha-card {
  min-width: 0;
}

.ag-pha-card .ag-module-body {
  margin-top: 14px;
}

.ag-pha-stat-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 12px;
}

.ag-pha-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--ag-fill);
}

.ag-pha-stat span {
  color: var(--ag-label-2);
  font-size: 11px;
  line-height: 1.4;
}

.ag-pha-stat strong {
  overflow: hidden;
  color: var(--ag-label);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.ag-pha-stat--wide strong {
  font-size: 12px;
  font-weight: 600;
  white-space: normal;
}

.ag-pha-observation-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ag-pha-observation {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--ag-fill);
}

.ag-pha-observation-name {
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.4;
}

.ag-pha-observation-value {
  color: var(--ag-label);
  font-size: 15px;
  font-weight: 650;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.ag-pha-observation-time {
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.4;
}

.ag-pha-bullet-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ag-pha-memory-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  color: var(--ag-label);
  font-size: 12.5px;
  line-height: 1.5;
}

.ag-pha-memory-item .ag-pill {
  flex: 0 0 auto;
  margin-top: 1px;
}

.ag-pha-citation-item {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  color: var(--ag-label);
  font-size: 12.5px;
  line-height: 1.45;
}

.ag-pha-citation-item > span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
}

.ag-pha-citation-meta {
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.4;
}

.ag-pha-goal-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
  color: var(--ag-label);
  font-size: 12.5px;
  line-height: 1.45;
}

.ag-pha-goal-item .ag-pill {
  flex: 0 0 auto;
}

.ag-pha-empty-copy {
  margin: 0;
  color: var(--ag-label-3);
  font-size: 12.5px;
  line-height: 1.6;
}

.ag-pha-card-foot {
  margin: 12px 0 0;
  color: var(--ag-label-3);
  font-size: 11.5px;
  line-height: 1.5;
}

.ag-pha-count-line {
  margin: 0 0 10px;
  color: var(--ag-label-2);
  font-size: 12.5px;
  line-height: 1.5;
}

.ag-pha-count-line strong {
  color: var(--ag-label);
  font-size: 19px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.ag-pha-disclaimer {
  margin: 0;
  padding: 10px 14px;
  border-radius: 12px;
  background: var(--ag-warn-soft);
  color: var(--ag-warn);
  font-size: 11.5px;
  line-height: 1.55;
}

.ag-pha-note {
  padding: 12px 16px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 14px;
  background: var(--ag-card);
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.6;
}

.ag-pha-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.ag-pha-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.ag-pha-section-title {
  margin: 3px 0 0;
  color: var(--ag-label);
  font-size: 16px;
  font-weight: 650;
  line-height: 1.3;
}

.ag-pha-source-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.ag-pha-source-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 16px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 16px;
  background: var(--ag-card);
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.035);
  transition: opacity 0.2s ease;
}

.ag-pha-source-card.is-disabled {
  opacity: 0.68;
}

.ag-pha-source-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.ag-pha-source-copy {
  min-width: 0;
}

.ag-pha-source-title {
  margin: 7px 0 3px;
  color: var(--ag-label);
  font-size: 15px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.ag-pha-source-meta {
  margin: 0;
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.45;
}

.ag-pha-toggle {
  flex: 0 0 auto;
  padding: 5px 10px;
  border: 0;
  border-radius: 999px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.3;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.ag-pha-toggle.is-on {
  background: var(--ag-success-soft);
  color: var(--ag-success);
}

.ag-pha-toggle:disabled {
  cursor: default;
  opacity: 0.6;
}

.ag-pha-source-description {
  margin: 0;
  color: var(--ag-label-2);
  font-size: 12.5px;
  line-height: 1.55;
}

.ag-pha-source-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
  padding-top: 10px;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-pha-source-link {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--ag-accent-strong);
  font-size: 11.5px;
  line-height: 1.45;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.ag-pha-source-link:hover {
  text-decoration: underline;
}

.ag-pha-source-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 2px;
}

.ag-pha-danger {
  color: var(--ag-error);
}

.ag-pha-danger-button {
  background: var(--ag-error);
}

.ag-pha-danger-button:hover:not(:disabled) {
  background: #944646;
}

.ag-pha-empty-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px;
  border: 1px dashed var(--ag-separator);
  border-radius: 16px;
  background: var(--ag-card);
  text-align: center;
}

.ag-pha-citation-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 0.5px solid var(--ag-separator);
  border-radius: 16px;
  background: var(--ag-card);
  list-style: none;
}

.ag-pha-citation-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 3px 12px;
  align-items: center;
  padding: 12px 14px;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-pha-citation-row:first-child {
  border-top: none;
}

.ag-pha-citation-title {
  color: var(--ag-label);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.4;
}

.ag-pha-citation-row .ag-pha-citation-meta {
  grid-column: 1;
}

.ag-pha-citation-link {
  grid-row: 1 / 3;
  grid-column: 2;
  color: var(--ag-accent-strong);
  font-size: 11.5px;
  text-decoration: none;
  white-space: nowrap;
}

.ag-pha-citation-link:hover {
  text-decoration: underline;
}

.ag-pha-modal-copy {
  margin: 0;
  color: var(--ag-label-2);
  font-size: 13px;
  line-height: 1.65;
}

.ag-pha-check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
}

.ag-pha-check input {
  accent-color: var(--ag-accent);
}

.ag-form-field > .ag-form-hint {
  display: block;
  color: var(--ag-label-3);
  font-size: 11.5px;
  font-weight: 400;
  line-height: 1.45;
}

.ag-pha-memory-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
}

.ag-pha-memory-count {
  color: var(--ag-label-2);
  font-size: 12.5px;
  line-height: 1.5;
}

.ag-pha-memory-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.ag-pha-memory-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 16px 18px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 16px;
  background: var(--ag-card);
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.035);
}

.ag-pha-memory-card.is-expired {
  border-style: dashed;
  background: var(--ag-fill);
}

.ag-pha-memory-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.ag-pha-memory-head > div:first-child {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.ag-pha-memory-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 2px;
}

.ag-pha-expired-pill {
  background: var(--ag-error-soft);
  color: var(--ag-error);
}

.ag-pha-memory-summary {
  margin: 0;
  color: var(--ag-label);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.5;
}

.ag-pha-memory-card.is-expired .ag-pha-memory-summary {
  color: var(--ag-label-3);
}

.ag-pha-memory-details {
  margin: 0;
  color: var(--ag-label-2);
  font-size: 12.5px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.ag-pha-memory-meta {
  margin: 2px 0 0;
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.45;
}

/* PHA weekly reports */
.ag-pha-report-page {
  container-type: inline-size;
  padding-bottom: 12px;
}

.ag-pha-report-toolbar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 16px;
  padding: 16px 18px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 18px;
  background: var(--ag-card);
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.03);
}

.ag-pha-report-week-field {
  display: flex;
  flex: 1 1 220px;
  flex-direction: column;
  gap: 6px;
  min-width: 200px;
  color: var(--ag-label);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
}

.ag-pha-report-week-field .ag-input {
  width: 100%;
  max-width: 260px;
  box-sizing: border-box;
}

.ag-pha-report-toolbar .ag-button-primary {
  min-width: 128px;
}

.ag-pha-report-layout {
  display: grid;
  grid-template-columns: minmax(250px, 300px) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.ag-pha-report-library {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 18px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 18px;
  background: var(--ag-card);
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.03);
}

.ag-pha-report-library-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.ag-pha-report-library-title {
  margin: 4px 0 0;
  color: var(--ag-label);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
}

.ag-pha-report-library-count {
  flex: 0 0 auto;
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.5;
  white-space: nowrap;
}

.ag-pha-report-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 600px;
  padding-right: 2px;
  overflow: auto;
}

.ag-pha-report-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 12px 13px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 14px;
  background: var(--ag-fill);
  color: var(--ag-label);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
}

.ag-pha-report-item:hover {
  border-color: rgba(90, 118, 166, 0.45);
}

.ag-pha-report-item:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

.ag-pha-report-item.is-active {
  border-color: var(--ag-accent);
  background: var(--ag-accent-soft);
}

.ag-pha-report-item-title {
  font-size: 13px;
  font-weight: 650;
  line-height: 1.4;
}

.ag-pha-report-item-meta {
  color: var(--ag-label-2);
  font-size: 11px;
  line-height: 1.45;
}

.ag-pha-report-detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.ag-pha-report-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 20px;
  background: linear-gradient(135deg, #ffffff 0%, #edf1f8 100%);
  box-shadow: var(--ag-card-shadow);
}

body[data-ds-dark-theme] .ag-pha-report-hero {
  background: linear-gradient(135deg, var(--ag-card) 0%, rgba(143, 167, 206, 0.16) 100%);
}

.ag-pha-report-title {
  margin: 4px 0 6px;
  color: var(--ag-label);
  font-size: 22px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.02em;
}

.ag-pha-report-period {
  margin: 0 0 6px;
  color: var(--ag-label);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
}

.ag-pha-report-meta {
  margin: 2px 0 0;
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.5;
}

.ag-pha-report-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px 20px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 18px;
  background: var(--ag-card);
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.03);
}

.ag-pha-report-section-title {
  margin: 0;
  color: var(--ag-label);
  font-size: 14px;
  font-weight: 700;
  line-height: 1.4;
}

.ag-pha-report-highlights,
.ag-pha-report-limitations {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding-left: 18px;
  color: var(--ag-label-2);
  font-size: 12.5px;
  line-height: 1.65;
}

.ag-pha-report-limitations {
  color: var(--ag-label-3);
  font-size: 11.5px;
}

.ag-pha-report-empty-copy {
  margin: 0;
  color: var(--ag-label-3);
  font-size: 12px;
  line-height: 1.6;
}

.ag-pha-report-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ag-pha-report-metric {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  padding: 14px 15px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 14px;
  background: var(--ag-fill);
}

.ag-pha-report-metric-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.ag-pha-report-metric-name {
  margin: 0;
  color: var(--ag-label);
  font-size: 13px;
  font-weight: 650;
  line-height: 1.4;
}

.ag-pha-report-metric-kind {
  flex: 0 0 auto;
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.4;
  white-space: nowrap;
}

.ag-pha-report-metric-value {
  margin: 0;
  color: var(--ag-label);
  font-size: 19px;
  font-weight: 700;
  line-height: 1.25;
}

.ag-pha-report-metric-meta {
  margin: 0;
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.5;
}

.ag-pha-report-metric-sources {
  margin: 2px 0 0;
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.ag-pha-report-goals,
.ag-pha-report-memories {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ag-pha-report-goal {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px 15px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 14px;
  background: var(--ag-fill);
}

.ag-pha-report-goal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.ag-pha-report-goal-title {
  margin: 0;
  color: var(--ag-label);
  font-size: 13px;
  font-weight: 650;
  line-height: 1.4;
}

.ag-pha-report-goal-target {
  margin: 6px 0 0;
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.45;
}

.ag-pha-report-goal-summary {
  margin: 0;
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.5;
}

.ag-pha-report-periods {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.ag-pha-report-period {
  display: inline-flex;
  flex-direction: column;
  gap: 2px;
  padding: 5px 8px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 10px;
  background: var(--ag-card);
  color: var(--ag-label-2);
  font-size: 10px;
  line-height: 1.35;
}

.ag-pha-report-period.is-met {
  border-color: transparent;
  background: var(--ag-success-soft);
  color: var(--ag-success);
}

.ag-pha-report-period.is-not_met {
  border-color: transparent;
  background: var(--ag-error-soft);
  color: var(--ag-error);
}

.ag-pha-report-period.is-in_progress {
  border-color: transparent;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
}

.ag-pha-report-period.is-upcoming {
  border-style: dashed;
  color: var(--ag-label-3);
}

.ag-pha-report-memory {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px 15px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 14px;
  background: var(--ag-fill);
}

.ag-pha-report-memory-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ag-pha-report-memory-source {
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.4;
  white-space: nowrap;
}

.ag-pha-report-memory-summary {
  margin: 0;
  color: var(--ag-label);
  font-size: 12.5px;
  line-height: 1.55;
}

@container (max-width: 900px) {
  .ag-pha-report-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-pha-report-list {
    max-height: 320px;
  }
}

@media (max-width: 720px) {
  .ag-pha-report-metrics,
  .ag-pha-report-goals,
  .ag-pha-report-memories {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-pha-report-hero {
    flex-direction: column;
  }
}

@media (max-width: 560px) {
  .ag-pha-report-toolbar {
    align-items: stretch;
  }

  .ag-pha-report-week-field {
    flex-basis: 100%;
    min-width: 0;
  }

  .ag-pha-report-library {
    padding: 14px;
  }

  .ag-pha-report-section {
    padding: 16px;
  }
}

@media (max-width: 1000px) {
  .ag-pha-hero {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-pha-journey-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ag-pha-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .ag-pha-grid,
  .ag-pha-source-grid,
  .ag-pha-memory-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-pha-observation-list {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-pha-ask-row {
    align-items: stretch;
    flex-direction: column;
  }
}

@media (max-width: 560px) {
  .ag-pha-journey-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-pha-hero {
    padding: 18px;
    border-radius: 18px;
  }

  .ag-pha-hero-title {
    font-size: 21px;
  }

  .ag-pha-stat-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ag-pha-stat--wide {
    grid-column: 1 / -1;
  }

  .ag-pha-source-head {
    flex-direction: column;
  }

  .ag-pha-source-foot {
    align-items: flex-start;
    flex-direction: column;
  }

  .ag-pha-citation-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-pha-citation-link {
    grid-row: auto;
    grid-column: 1;
    margin-top: 3px;
  }
}

@media (min-width: 1800px) {
  .ag-pha-hero {
    grid-template-columns: minmax(0, 1.15fr) minmax(320px, 0.85fr);
    align-items: center;
  }

  .ag-pha-journey-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

/* V0.7 daily overview: one main workspace with progressive, in-page analysis. */
.angelica-root[data-dsh-angelica-view="v1.0"] .angelica-content,
.angelica-root[data-dsh-angelica-view="v1.0"] .angelica-topbar .angelica-topbar-inner {
  max-width: 1320px;
}

.angelica-root[data-dsh-angelica-view="v1.0"] .angelica-workspace,
.angelica-root[data-dsh-angelica-view="v1.0"].is-coach-compact .angelica-workspace {
  display: block;
  min-width: 0;
}

.angelica-root[data-dsh-angelica-view="v1.0"] .angelica-stage {
  width: 100%;
  min-width: 0;
}

.ag-v7-overview {
  gap: 18px;
  max-width: 1240px;
  margin: 0 auto;
}

.ag-v7-overview-head {
  align-items: center;
  padding: 2px 2px 4px;
}

.ag-v7-overview-head .ag-health-title {
  font-size: clamp(30px, 3vw, 36px);
}

.ag-v7-overview-actions {
  display: flex;
  align-items: center;
  flex: 0 0 auto !important;
  gap: 8px;
}

.ag-v7-today {
  padding: 6px 10px;
  border-radius: 999px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 12px;
  white-space: nowrap;
}

.ag-v7-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 12px;
  color: var(--ag-label-2);
  background: var(--ag-card);
  font-size: 12px;
}

.ag-v7-notice.is-warning {
  border-color: transparent;
  background: var(--ag-warn-soft);
  color: var(--ag-warn);
}

.ag-v7-sync {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px 22px;
  padding: 16px 18px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 18px;
  background: var(--ag-card);
  box-shadow: 0 1px 2px rgba(29, 29, 31, 0.025);
}

.ag-v7-sync-main {
  display: flex;
  align-items: center;
  flex: 1 1 280px;
  gap: 12px;
  min-width: 0;
}

.ag-v7-status-dot {
  width: 9px;
  height: 9px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--ag-label-3);
  box-shadow: 0 0 0 5px var(--ag-fill);
}

.ag-v7-status-dot.is-available {
  background: var(--ag-success);
  box-shadow: 0 0 0 5px var(--ag-success-soft);
}

.ag-v7-sync-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.ag-v7-sync-title-row h3 {
  margin: 0;
  color: var(--ag-label);
  font-size: 14px;
  font-weight: 650;
}

.ag-v7-sync-main p {
  margin: 4px 0 0;
  color: var(--ag-label-2);
  font-size: 11.5px;
  line-height: 1.45;
}

.ag-v7-sync-times {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  flex: 1 1 350px;
  gap: 16px;
  min-width: 0;
  margin: 0;
}

.ag-v7-sync-times div {
  min-width: 0;
}

.ag-v7-sync-times dt {
  color: var(--ag-label-3);
  font-size: 10.5px;
}

.ag-v7-sync-times dd {
  margin: 3px 0 0;
  overflow-wrap: anywhere;
  color: var(--ag-label);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.ag-v7-sync-actions {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 8px;
}

.ag-v7-sync-result {
  flex: 1 0 100%;
  padding-top: 11px;
  border-top: 0.5px solid var(--ag-separator);
  color: var(--ag-success);
  font-size: 12px;
  line-height: 1.5;
}

.ag-v7-sync-result.is-error {
  color: var(--ag-error);
}

.ag-v7-coach {
  display: grid;
  grid-template-columns: auto minmax(190px, 0.75fr) minmax(240px, 1.4fr) auto;
  grid-template-areas: "mark copy input button";
  align-items: center;
  gap: 12px;
  padding: 13px 16px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 16px;
  background: var(--ag-accent-soft);
}

.ag-v7-coach-mark {
  display: grid;
  grid-area: mark;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--ag-card);
  color: var(--ag-accent-strong);
  font-size: 15px;
  font-weight: 750;
}

.ag-v7-coach-copy {
  display: flex;
  grid-area: copy;
  flex-direction: column;
  min-width: 0;
}

.ag-v7-coach-copy strong {
  color: var(--ag-label);
  font-size: 13px;
}

.ag-v7-coach-copy span {
  color: var(--ag-label-2);
  font-size: 11px;
  line-height: 1.4;
}

.ag-v7-coach-input {
  grid-area: input;
  border-color: transparent;
}

.ag-v7-coach > .ag-button-secondary {
  grid-area: button;
}

.ag-v7-coach > .ag-form-error {
  grid-column: 1 / -1;
  margin: 0;
}

.ag-button-secondary {
  appearance: none;
  min-height: 36px;
  padding: 8px 13px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 10px;
  background: var(--ag-card);
  color: var(--ag-accent-strong);
  font: inherit;
  font-size: 12px;
  font-weight: 650;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 160ms ease, background 160ms ease, box-shadow 160ms ease;
}

.ag-button-secondary:hover:not(:disabled) {
  border-color: var(--ag-accent);
  background: var(--ag-accent-soft);
}

.ag-button-secondary:disabled {
  cursor: default;
  opacity: 0.48;
}

.ag-button-secondary:focus-visible,
.ag-v7-expand-button:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

.ag-v7-domain-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: stretch;
  gap: 16px;
  min-width: 0;
}

.ag-v7-domain {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 0.5px solid var(--ag-separator);
  border-radius: 20px;
  background: var(--ag-card);
  box-shadow: var(--ag-card-shadow);
}

.ag-v7-domain.is-expanded {
  grid-column: 1 / -1;
}

.ag-v7-domain-head {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
  padding: 18px 18px 0;
}

.ag-v7-domain-glyph {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  border-radius: 12px;
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
  font-size: 15px;
  font-weight: 700;
}

.ag-v7-domain-glyph.is-sleep {
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
}

.ag-v7-domain-glyph.is-training {
  background: var(--ag-success-soft);
  color: var(--ag-accent-strong);
}

.ag-v7-domain-glyph.is-diet {
  background: var(--ag-warn-soft);
  color: var(--ag-warn);
}

.ag-v7-domain-heading {
  flex: 1 1 auto;
  min-width: 0;
}

.ag-v7-domain-heading h3 {
  margin: 2px 0 0;
  color: var(--ag-label);
  font-size: 17px;
  font-weight: 680;
  letter-spacing: -0.015em;
}

.ag-v7-expand-button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 5px;
  min-height: 32px;
  padding: 6px 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--ag-label-2);
  font: inherit;
  font-size: 11px;
  white-space: nowrap;
  cursor: pointer;
}

.ag-v7-expand-button:hover {
  background: var(--ag-fill);
  color: var(--ag-label);
}

.ag-v7-domain-summary {
  flex: 1 1 auto;
  padding: 18px;
}

.ag-v7-metric-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.ag-v7-metric {
  min-width: 0;
}

.ag-v7-metric-label {
  display: block;
  color: var(--ag-label-2);
  font-size: 11.5px;
  font-weight: 550;
}

.ag-v7-metric-value-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 5px;
  min-height: 38px;
  margin-top: 5px;
}

.ag-v7-metric-value {
  color: var(--ag-label);
  font-size: clamp(22px, 2.1vw, 29px);
  font-weight: 680;
  letter-spacing: -0.035em;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}

.ag-v7-metric-value.is-empty {
  color: var(--ag-label-3);
}

.ag-v7-metric-unit {
  color: var(--ag-label-2);
  font-size: 11px;
}

.ag-v7-metric-meta {
  display: block;
  margin-top: 5px;
  color: var(--ag-label-3);
  font-size: 10.5px;
  line-height: 1.45;
}

.ag-v7-domain-note {
  margin: 16px 0 0;
  padding-top: 12px;
  border-top: 0.5px solid var(--ag-separator);
  color: var(--ag-label-2);
  font-size: 12px;
}

.ag-v7-domain-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px 10px 18px;
  border-top: 0.5px solid var(--ag-separator);
  background: var(--ag-fill);
}

.ag-v7-domain-footer > span {
  color: var(--ag-label-3);
  font-size: 10px;
  line-height: 1.4;
}

.ag-v7-domain-details {
  padding: 20px 18px;
  border-top: 0.5px solid var(--ag-separator);
  animation: ag-fade-in 0.18s ease-out both;
}

.ag-v7-analysis-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.ag-v7-analysis-block {
  min-width: 0;
  padding: 16px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 16px;
  background: var(--ag-bg);
}

.ag-v7-analysis-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.ag-v7-analysis-head h4 {
  margin: 0;
  color: var(--ag-label);
  font-size: 14px;
  font-weight: 650;
}

.ag-v7-analysis-head p {
  margin: 3px 0 0;
  color: var(--ag-label-3);
  font-size: 10.5px;
}

.ag-v7-analysis-meta {
  display: grid;
  grid-template-columns: 1.2fr 1fr 1fr;
  gap: 10px;
  margin: 10px 0 0;
  padding-top: 12px;
  border-top: 0.5px solid var(--ag-separator);
}

.ag-v7-analysis-meta div {
  min-width: 0;
}

.ag-v7-analysis-meta dt {
  color: var(--ag-label-3);
  font-size: 10px;
}

.ag-v7-analysis-meta dd {
  margin: 3px 0 0;
  overflow-wrap: anywhere;
  color: var(--ag-label-2);
  font-size: 10.5px;
  line-height: 1.45;
}

.ag-v7-macros {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 16px;
}

.ag-v7-macros > span {
  padding: 5px 8px;
  border-radius: 8px;
  background: var(--ag-fill);
  color: var(--ag-label-3);
  font-size: 10.5px;
}

.ag-v7-macros strong {
  margin-left: 3px;
  color: var(--ag-label-2);
  font-weight: 600;
}

.ag-v7-meal-list {
  display: flex;
  flex-direction: column;
  gap: 0;
  min-height: 248px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ag-v7-meal-list li {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 0;
  border-bottom: 0.5px solid var(--ag-separator);
  color: var(--ag-label-2);
  font-size: 11px;
}

.ag-v7-meal-list li > div {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ag-v7-meal-list strong {
  color: var(--ag-label);
  font-size: 12px;
}

.ag-v7-meal-list li > div span {
  margin-top: 3px;
  overflow-wrap: anywhere;
  color: var(--ag-label-3);
}

.ag-v7-meal-list li > span {
  flex: 0 0 auto;
  font-variant-numeric: tabular-nums;
}

.ag-v7-followup-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.ag-v7-followup {
  min-width: 0;
  padding: 18px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 18px;
  background: var(--ag-card);
}

.ag-v7-followup > header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.ag-v7-followup h3 {
  margin: 3px 0 0;
  color: var(--ag-label);
  font-size: 16px;
}

.ag-v7-followup > p {
  margin: 14px 0;
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.65;
}

.ag-v7-goal-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}

.ag-v7-goal-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 12px;
  border-radius: 12px;
  background: var(--ag-fill);
}

.ag-v7-goal-item > div {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.ag-v7-goal-item strong {
  overflow-wrap: anywhere;
  color: var(--ag-label);
  font-size: 12px;
}

.ag-v7-goal-item > div span {
  color: var(--ag-label-3);
  font-size: 10.5px;
}

.ag-v7-goal-progress {
  flex: 0 1 48%;
  color: var(--ag-label-2);
  font-size: 10.5px;
  text-align: right;
}

.ag-v7-empty-copy {
  margin-bottom: 0 !important;
}

@media (min-width: 1180px) {
  .angelica-root[data-dsh-angelica-view="v1.0"] .angelica-stage .ag-business-grid {
    grid-template-columns: minmax(0, 1fr) minmax(270px, 0.42fr);
  }
}

.angelica-root.is-coach-tight .ag-v7-domain-grid,
.angelica-root.is-coach-compact .ag-v7-domain-grid {
  grid-template-columns: minmax(0, 1fr);
}

.angelica-root.is-coach-tight .ag-v7-domain.is-expanded,
.angelica-root.is-coach-compact .ag-v7-domain.is-expanded {
  grid-column: auto;
}

@media (max-width: 1100px) {
  .angelica-root[data-dsh-angelica-view="v1.0"] .angelica-topbar .angelica-topbar-inner {
    flex-wrap: wrap;
    gap: 10px 12px;
  }

  .angelica-root[data-dsh-angelica-view="v1.0"] .angelica-topbar .angelica-topbar-inner .angelica-nav-tabs {
    order: 3;
    width: 100%;
    margin: 0;
  }
}

@media (max-width: 1050px) {
  .ag-v7-sync-times {
    order: 3;
    flex-basis: 100%;
    padding-top: 12px;
    border-top: 0.5px solid var(--ag-separator);
  }

  .ag-v7-domain-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-v7-domain.is-expanded {
    grid-column: auto;
  }

  .ag-v7-metric-value {
    font-size: 28px;
  }
}

@media (max-width: 900px) {
  .ag-v7-coach {
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-areas:
      "mark copy button"
      "input input input";
  }

  .ag-v7-analysis-grid,
  .ag-v7-followup-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 600px) {
  .angelica-root[data-dsh-angelica-view="v1.0"] .angelica-topbar .angelica-topbar-inner .angelica-nav-tabs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    overflow: visible;
  }

  .angelica-root[data-dsh-angelica-view="v1.0"] .angelica-nav-tabs .angelica-tab {
    justify-content: center;
    min-width: 0;
  }

  .ag-v7-overview {
    gap: 14px;
  }

  .ag-v7-overview-head {
    gap: 10px;
  }

  .ag-v7-overview-actions {
    width: 100%;
    justify-content: space-between;
  }

  .ag-v7-notice {
    align-items: flex-start;
  }

  .ag-v7-sync {
    align-items: flex-start;
    gap: 13px;
    padding: 15px;
  }

  .ag-v7-sync-main {
    flex-basis: calc(100% - 112px);
  }

  .ag-v7-sync-actions {
    margin-left: auto;
  }

  .ag-v7-sync-actions .ag-text-button {
    display: none;
  }

  .ag-v7-sync-times {
    gap: 10px;
  }

  .ag-v7-coach {
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas:
      "mark copy"
      "input input"
      "button button";
    padding: 14px;
  }

  .ag-v7-coach > .ag-button-secondary {
    width: 100%;
  }

  .ag-v7-domain {
    border-radius: 17px;
  }

  .ag-v7-domain-head {
    align-items: flex-start;
    padding: 16px 15px 0;
  }

  .ag-v7-domain-summary,
  .ag-v7-domain-details {
    padding: 16px 15px;
  }

  .ag-v7-domain-footer {
    padding-left: 15px;
  }

  .ag-v7-domain-footer > span {
    max-width: 55%;
  }

  .ag-v7-analysis-block {
    padding: 12px;
  }

  .ag-v7-analysis-meta {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-v7-analysis-meta div {
    display: grid;
    grid-template-columns: 74px minmax(0, 1fr);
    gap: 8px;
  }

  .ag-v7-analysis-meta dd {
    margin-top: 0;
  }

  .ag-v7-followup {
    padding: 16px;
  }

  .ag-v7-goal-item {
    align-items: flex-start;
    flex-direction: column;
  }

  .ag-v7-goal-progress {
    flex-basis: auto;
    text-align: left;
  }
}

@media (max-width: 420px) {
  .ag-v7-metric-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-v7-metric {
    padding-bottom: 11px;
    border-bottom: 0.5px solid var(--ag-separator);
  }

  .ag-v7-metric:last-child {
    padding-bottom: 0;
    border-bottom: 0;
  }

  .ag-v7-expand-button {
    padding-right: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ag-v7-domain-details,
  .ag-button-secondary {
    animation: none;
    transition: none;
  }
}

/* V0.8 weekly review: calendar-faithful rhythm, lifestyle summaries and comparisons. */
.ag-pha-report-section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.ag-pha-report-section-copy {
  margin: 4px 0 0;
  color: var(--ag-label-3);
  font-size: 12px;
  line-height: 1.5;
}

.ag-pha-report-rhythm-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background: var(--ag-fill);
}

.ag-pha-report-rhythm-tabs button {
  min-height: 36px;
  padding: 7px 12px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--ag-label-2);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease;
}

.ag-pha-report-rhythm-tabs button:hover {
  color: var(--ag-label);
  background: var(--ag-card);
}

.ag-pha-report-rhythm-tabs button:focus-visible {
  outline: none;
  box-shadow: var(--ag-focus);
}

.ag-pha-report-rhythm-tabs button.is-active {
  background: var(--ag-card);
  color: var(--ag-accent-strong);
  box-shadow: 0 1px 3px rgba(29, 29, 31, 0.08);
}

.ag-pha-report-rhythm-panel {
  min-width: 0;
}

.ag-pha-report-week-chart {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 10px;
  min-width: 0;
  padding-top: 4px;
}

.ag-pha-report-week-day {
  display: grid;
  grid-template-rows: 22px 148px 20px 18px;
  gap: 3px;
  min-width: 0;
  text-align: center;
}

.ag-pha-report-week-value {
  overflow: hidden;
  color: var(--ag-label-2);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-pha-report-week-track {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  min-width: 0;
  height: 148px;
  border-bottom: 1px solid var(--ag-separator);
  background: linear-gradient(to top, var(--ag-fill) 1px, transparent 1px);
}

.ag-pha-report-week-bar {
  display: block;
  width: min(44px, 68%);
  min-height: 3px;
  border-radius: 7px 7px 2px 2px;
  background: var(--ag-accent);
  opacity: 0.86;
}

.ag-pha-report-week-bar.is-zero {
  background: var(--ag-label-3);
  opacity: 0.5;
}

.ag-pha-report-week-missing {
  align-self: center;
  color: var(--ag-label-3);
  font-size: 14px;
}

.ag-pha-report-week-weekday {
  color: var(--ag-label);
  font-size: 12px;
  font-weight: 600;
  line-height: 20px;
}

.ag-pha-report-week-date {
  overflow: hidden;
  color: var(--ag-label-3);
  font-size: 12px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ag-pha-report-rhythm-summary {
  margin: 10px 0 0;
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.5;
  text-align: right;
}

.ag-pha-report-rhythm-summary strong {
  color: var(--ag-label);
  font-weight: 700;
}

.ag-pha-report-lifestyle {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  align-items: start;
}

.ag-pha-report-lifestyle-lead {
  margin: 0;
  color: var(--ag-label-2);
  font-size: 13px;
  line-height: 1.4;
}

.ag-pha-report-lifestyle-lead strong {
  color: var(--ag-label);
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -0.03em;
}

.ag-pha-report-lifestyle-lead span {
  color: var(--ag-label-3);
}

.ag-pha-report-nutrition-grid,
.ag-pha-report-training-totals {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}

.ag-pha-report-nutrition-grid > div,
.ag-pha-report-training-totals > div {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding-top: 10px;
  border-top: 1px solid var(--ag-separator);
}

.ag-pha-report-nutrition-grid span,
.ag-pha-report-training-totals span {
  color: var(--ag-label-3);
  font-size: 12px;
  line-height: 1.4;
}

.ag-pha-report-nutrition-grid strong,
.ag-pha-report-training-totals strong {
  color: var(--ag-label);
  font-size: 15px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  line-height: 1.4;
}

.ag-pha-report-training-types {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ag-pha-report-training-types span {
  padding: 5px 8px;
  border-radius: 8px;
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.4;
}

.ag-pha-report-lifestyle-compare {
  margin: 0;
  padding-top: 10px;
  border-top: 1px solid var(--ag-separator);
  color: var(--ag-label-3);
  font-size: 12px;
  line-height: 1.55;
}

@media (max-width: 720px) {
  .ag-pha-report-lifestyle {
    grid-template-columns: minmax(0, 1fr);
  }

  .ag-pha-report-week-chart {
    gap: 5px;
  }

  .ag-pha-report-week-day {
    grid-template-rows: 22px 124px 20px 18px;
  }

  .ag-pha-report-week-track {
    height: 124px;
  }
}

@media (max-width: 560px) {
  .ag-pha-report-rhythm-tabs button {
    min-height: 44px;
    padding-inline: 10px;
  }

  .ag-pha-report-week-chart {
    gap: 3px;
  }

  .ag-pha-report-week-bar {
    width: 72%;
  }

  .ag-pha-report-section-head {
    gap: 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ag-pha-report-rhythm-tabs button {
    transition: none;
  }
}

/* V0.9 weekly review loop: deterministic clues, separate AI review and traceable appendix. */
.ag-pha-report-ai {
  border-color: rgba(90, 118, 166, 0.3);
}

.ag-pha-ai-pill {
  background: var(--ag-accent-soft);
  color: var(--ag-accent-strong);
}

.ag-pha-report-ai-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.ag-pha-report-ai-actions .ag-button-primary,
.ag-pha-report-ai-actions .ag-text-button,
.ag-pha-action-button {
  min-height: 44px;
}

.ag-pha-report-ai-copy {
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--ag-fill);
  color: var(--ag-label);
  font-size: 13px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.ag-pha-report-ai-copy p {
  margin: 0;
  white-space: pre-wrap;
}

.ag-pha-report-ai-copy p + p {
  margin-top: 10px;
}

.ag-pha-report-review-meta {
  margin: 0;
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.55;
}

.ag-pha-review-stale {
  background: var(--ag-warn-soft);
  color: var(--ag-warn);
}

.ag-pha-report-action-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--ag-separator);
}

.ag-pha-report-action-head,
.ag-pha-report-action-title-row,
.ag-pha-report-clue-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.ag-pha-report-action-head {
  align-items: center;
}

.ag-pha-report-action-head h5,
.ag-pha-report-action-title-row h5,
.ag-pha-report-clue-head h5 {
  margin: 0;
  color: var(--ag-label);
  font-size: 13px;
  font-weight: 650;
  line-height: 1.45;
}

.ag-pha-report-action-head > span,
.ag-pha-report-clue-head > span {
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.45;
}

.ag-pha-report-action-list,
.ag-pha-report-clue-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ag-pha-report-action,
.ag-pha-report-clue {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px;
  border: 0.5px solid var(--ag-separator);
  border-radius: 12px;
  background: var(--ag-fill);
}

.ag-pha-report-action.is-approved {
  background: var(--ag-success-soft);
}

.ag-pha-report-action-title-row > div {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 7px;
  min-width: 0;
}

.ag-pha-action-status {
  flex: 0 0 auto;
  color: var(--ag-label-2);
  font-size: 11px;
  font-weight: 650;
}

.ag-pha-action-status.is-approved {
  color: var(--ag-success);
}

.ag-pha-report-action p,
.ag-pha-report-clue p {
  margin: 0;
  color: var(--ag-label-2);
  font-size: 12px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}

.ag-pha-report-action small,
.ag-pha-report-clue small {
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.ag-pha-action-button {
  align-self: flex-start;
  padding-inline: 0;
}

.ag-pha-report-appendix {
  padding: 0;
}

.ag-pha-report-appendix > summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 72px;
  padding: 16px 20px;
  color: var(--ag-label);
  cursor: pointer;
  list-style: none;
}

.ag-pha-report-appendix > summary::-webkit-details-marker {
  display: none;
}

.ag-pha-report-appendix > summary:focus-visible {
  outline: 2px solid var(--ag-accent);
  outline-offset: -3px;
  border-radius: 18px;
}

.ag-pha-report-appendix > summary > span:first-child {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ag-pha-report-appendix > summary strong {
  font-size: 14px;
  line-height: 1.4;
}

.ag-pha-report-appendix > summary small {
  color: var(--ag-label-3);
  font-size: 11px;
  font-weight: 400;
  line-height: 1.5;
}

.ag-pha-report-appendix[open] > summary {
  border-bottom: 1px solid var(--ag-separator);
}

.ag-pha-report-appendix-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 16px 20px 20px;
}

.ag-pha-report-appendix-notes {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding-left: 18px;
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.55;
}

.ag-pha-report-table-scroll {
  max-width: 100%;
  overflow-x: auto;
  overscroll-behavior-inline: contain;
  border: 0.5px solid var(--ag-separator);
  border-radius: 12px;
}

.ag-pha-report-table {
  width: 100%;
  min-width: 960px;
  border-collapse: collapse;
  color: var(--ag-label-2);
  font-size: 11px;
  line-height: 1.5;
  text-align: left;
}

.ag-pha-report-table th,
.ag-pha-report-table td {
  padding: 11px 12px;
  border-bottom: 1px solid var(--ag-separator);
  vertical-align: top;
}

.ag-pha-report-table tr:last-child th,
.ag-pha-report-table tr:last-child td {
  border-bottom: 0;
}

.ag-pha-report-table thead th {
  background: var(--ag-fill);
  color: var(--ag-label-2);
  font-size: 10.5px;
  font-weight: 650;
  white-space: nowrap;
}

.ag-pha-report-table tbody th {
  min-width: 155px;
  color: var(--ag-label);
  font-weight: 500;
}

.ag-pha-report-table tbody th strong,
.ag-pha-report-table tbody td span,
.ag-pha-report-table tbody td small,
.ag-pha-report-table tbody th small {
  display: block;
}

.ag-pha-report-table tbody td small,
.ag-pha-report-table tbody th small {
  margin-top: 3px;
  color: var(--ag-label-3);
  font-size: 10px;
  font-weight: 400;
}

.ag-pha-report-table .ag-text-button {
  min-height: 44px;
  padding: 0;
  white-space: nowrap;
}

.ag-pha-trace-modal {
  width: min(780px, calc(100vw - 32px));
}

.ag-pha-trace-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ag-pha-trace-list article {
  padding: 11px 12px;
  border-radius: 10px;
  background: var(--ag-fill);
}

.ag-pha-trace-list article > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.ag-pha-trace-list strong {
  color: var(--ag-label);
  font-size: 14px;
}

.ag-pha-trace-list span,
.ag-pha-trace-list p,
.ag-pha-trace-list small {
  color: var(--ag-label-3);
  font-size: 11px;
  line-height: 1.5;
}

.ag-pha-trace-list p {
  margin: 4px 0 0;
}

.ag-pha-trace-list small {
  display: block;
  margin-top: 4px;
}

@media (max-width: 900px) {
  .ag-pha-report-action-list,
  .ag-pha-report-clue-list {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 560px) {
  .ag-pha-report-appendix > summary,
  .ag-pha-report-action-head,
  .ag-pha-report-action-title-row,
  .ag-pha-report-clue-head,
  .ag-pha-trace-list article > div {
    align-items: flex-start;
    flex-direction: column;
  }

  .ag-pha-report-appendix > summary {
    padding: 16px;
  }

  .ag-pha-report-appendix-body {
    padding: 14px 16px 16px;
  }

  .ag-pha-report-ai-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .ag-pha-report-ai-actions .ag-button-primary,
  .ag-pha-report-ai-actions .ag-text-button {
    width: 100%;
  }
}

`;
