import { useEffect, useState, type FormEvent } from 'react';
import type {
  AngelicaApi,
  AngelicaReferenceSource,
  AngelicaReferenceSourceInput,
  AngelicaReferenceSourceList,
  AngelicaReferenceSourceOrigin,
  AngelicaReferenceSourceScope,
  AngelicaReferenceSourceType,
  AngelicaReferenceSourceUpdate,
} from './api.js';
import { formatIso } from './format.js';
import type { PageProps } from './registry.js';
import { Modal } from './ui.js';

const SOURCE_TYPE_LABELS: Record<AngelicaReferenceSourceType, string> = {
  international_organization: '国际组织',
  government: '政府机构',
  professional_society: '专业学会',
  medical_reference: '医学参考',
  guideline: '指南',
  academic: '学术文献',
  other: '其他',
};

const SOURCE_TYPE_OPTIONS: ReadonlyArray<{
  value: AngelicaReferenceSourceType;
  label: string;
}> = [
  { value: 'international_organization', label: '国际组织' },
  { value: 'government', label: '政府机构' },
  { value: 'professional_society', label: '专业学会' },
  { value: 'medical_reference', label: '医学参考手册' },
  { value: 'guideline', label: '指南/共识' },
  { value: 'academic', label: '学术文献' },
  { value: 'other', label: '其他' },
];

const SCOPE_LABELS: Record<AngelicaReferenceSourceScope, string> = {
  site: '站点',
  page: '具体页面',
};

const ORIGIN_LABELS: Record<AngelicaReferenceSourceOrigin, string> = {
  builtin: '内置',
  manual: '手动添加',
};

function sourceTypeLabel(sourceType: AngelicaReferenceSourceType): string {
  return SOURCE_TYPE_LABELS[sourceType] ?? sourceType;
}

interface SourceFormModalProps {
  api: AngelicaApi;
  editSource: AngelicaReferenceSource | null;
  onClose: () => void;
  onSaved: () => void;
}

function SourceFormModal({ api, editSource, onClose, onSaved }: SourceFormModalProps) {
  const [title, setTitle] = useState(editSource?.title ?? '');
  const [organization, setOrganization] = useState(editSource?.organization ?? '');
  const [sourceType, setSourceType] = useState<AngelicaReferenceSourceType>(
    editSource?.sourceType ?? 'medical_reference',
  );
  const [scope, setScope] = useState<AngelicaReferenceSourceScope>(
    editSource?.scope ?? 'page',
  );
  const [url, setUrl] = useState(editSource?.url ?? '');
  const [description, setDescription] = useState(editSource?.description ?? '');
  const [edition, setEdition] = useState(editSource?.edition ?? '');
  const [enabled, setEnabled] = useState(editSource?.enabled ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (saving) return;
    try {
      const cleanTitle = title.trim();
      const cleanOrganization = organization.trim();
      const cleanUrl = url.trim();
      if (!cleanTitle) throw new Error('请填写来源标题');
      if (!cleanOrganization) throw new Error('请填写机构名称');
      if (!cleanUrl) throw new Error('请填写来源链接');
      const base: AngelicaReferenceSourceInput = {
        title: cleanTitle,
        organization: cleanOrganization,
        sourceType,
        scope,
        url: cleanUrl,
        description: description.trim() || null,
        edition: edition.trim() || null,
        enabled,
      };
      setSaving(true);
      setError(null);
      if (editSource) {
        const payload: AngelicaReferenceSourceUpdate = base;
        await api.updateReferenceSource(editSource.id, payload);
      } else {
        await api.createReferenceSource(base);
      }
      onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '保存来源失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={editSource ? '编辑手动来源' : '添加手动来源'}
      eyebrow="REFERENCE SOURCE"
      onClose={onClose}
      testId="angelica-source-modal"
    >
      <form className="ag-business-form" onSubmit={(event) => void handleSubmit(event)}>
        <label className="ag-form-field">
          <span>来源标题</span>
          <input
            className="ag-input"
            required
            maxLength={120}
            value={title}
            placeholder="例如：默沙东诊疗手册（中文）"
            onChange={(event) => setTitle(event.target.value)}
            data-testid="angelica-source-title"
          />
        </label>
        <div className="ag-form-grid ag-form-grid--two">
          <label className="ag-form-field">
            <span>发布机构</span>
            <input
              className="ag-input"
              required
              maxLength={100}
              value={organization}
              placeholder="例如：默沙东"
              onChange={(event) => setOrganization(event.target.value)}
              data-testid="angelica-source-organization"
            />
          </label>
          <label className="ag-form-field">
            <span>来源类型</span>
            <select
              className="ag-select"
              value={sourceType}
              onChange={(event) => setSourceType(event.target.value as AngelicaReferenceSourceType)}
              data-testid="angelica-source-type"
            >
              {SOURCE_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="ag-form-grid ag-form-grid--two">
          <label className="ag-form-field">
            <span>收录范围</span>
            <select
              className="ag-select"
              value={scope}
              onChange={(event) => setScope(event.target.value as AngelicaReferenceSourceScope)}
              data-testid="angelica-source-scope"
            >
              <option value="site">整个站点/目录</option>
              <option value="page">具体页面</option>
            </select>
          </label>
          <label className="ag-form-field">
            <span>版本或更新</span>
            <input
              className="ag-input"
              maxLength={100}
              value={edition}
              placeholder="可选，例如：第 20 版或 2026-11"
              onChange={(event) => setEdition(event.target.value)}
              data-testid="angelica-source-edition"
            />
          </label>
        </div>
        <label className="ag-form-field">
          <span>来源链接</span>
          <input
            className="ag-input"
            type="url"
            required
            maxLength={2000}
            value={url}
            placeholder="https://example.org/health/topic"
            onChange={(event) => setUrl(event.target.value)}
            data-testid="angelica-source-url"
          />
          <span className="ag-form-hint">
            仅支持公网 https 地址。选择“站点/目录”时，会覆盖该路径前缀下的页面；选择“具体页面”时，只匹配这一个链接。
          </span>
        </label>
        <label className="ag-form-field">
          <span>说明（可选）</span>
          <textarea
            className="ag-input ag-textarea"
            rows={3}
            maxLength={500}
            value={description}
            placeholder="这个来源适合回答什么问题？"
            onChange={(event) => setDescription(event.target.value)}
            data-testid="angelica-source-description"
          />
        </label>
        <label className="ag-pha-check">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
            data-testid="angelica-source-enabled"
          />
          <span>添加后立即启用</span>
        </label>
        {error ? (
          <div className="ag-form-error" role="alert">
            {error}
          </div>
        ) : null}
        <div className="ag-form-actions">
          <button type="button" className="ag-text-button" onClick={onClose}>
            取消
          </button>
          <button
            type="submit"
            className="ag-button-primary"
            disabled={saving}
            data-testid="angelica-source-save"
          >
            {saving ? '正在保存…' : editSource ? '保存修改' : '添加来源'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function SourceCard({
  source,
  toggling,
  onToggle,
  onEdit,
  onDelete,
}: {
  source: AngelicaReferenceSource;
  toggling: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <article
      className={`ag-pha-source-card${source.enabled ? '' : ' is-disabled'}`}
      data-testid={`angelica-source-${source.id}`}
    >
      <header className="ag-pha-source-head">
        <div className="ag-pha-source-copy">
          <span className={`ag-pill ag-pill--muted`}>
            {ORIGIN_LABELS[source.origin]} · {sourceTypeLabel(source.sourceType)}
          </span>
          <h3 className="ag-pha-source-title">{source.title}</h3>
          <p className="ag-pha-source-meta">
            {source.organization}
            {source.edition ? ` · ${source.edition}` : ''} · {SCOPE_LABELS[source.scope]}
          </p>
        </div>
        <button
          type="button"
          className={`ag-pha-toggle${source.enabled ? ' is-on' : ''}`}
          aria-pressed={source.enabled}
          onClick={onToggle}
          disabled={toggling}
          data-testid={`angelica-source-toggle-${source.id}`}
        >
          {toggling ? '更新中…' : source.enabled ? '已启用' : '已停用'}
        </button>
      </header>
      {source.description ? <p className="ag-pha-source-description">{source.description}</p> : null}
      <div className="ag-pha-source-foot">
        <a
          className="ag-pha-source-link"
          href={source.url}
          target="_blank"
          rel="noreferrer"
          title={source.url}
        >
          {source.url}
        </a>
        {source.origin === 'manual' ? (
          <div className="ag-pha-source-actions">
            <button
              type="button"
              className="ag-text-button"
              onClick={onEdit}
              data-testid={`angelica-source-edit-${source.id}`}
            >
              编辑
            </button>
            <button
              type="button"
              className="ag-text-button ag-pha-danger"
              onClick={onDelete}
              data-testid={`angelica-source-delete-${source.id}`}
            >
              删除
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}

export function ReferenceSourcesPage({ api, notifyDataChanged }: PageProps) {
  const [data, setData] = useState<AngelicaReferenceSourceList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [modalSource, setModalSource] = useState<AngelicaReferenceSource | 'new' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AngelicaReferenceSource | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    api
      .referenceSources(controller.signal)
      .then((value) => {
        if (!active) return;
        setData(value);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof Error && caught.name === 'AbortError') return;
        setError(caught instanceof Error ? caught.message : '来源库读取失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, reloadTick]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refresh = (): void => {
    setReloadTick((value) => value + 1);
  };

  const handleToggle = async (source: AngelicaReferenceSource): Promise<void> => {
    if (togglingId !== null) return;
    setTogglingId(source.id);
    setError(null);
    try {
      await api.updateReferenceSource(source.id, { enabled: !source.enabled });
      setToast(source.enabled ? '来源已停用' : '来源已启用');
      notifyDataChanged?.();
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '更新来源失败');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (): Promise<void> => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await api.deleteReferenceSource(deleteTarget.id);
      setDeleteTarget(null);
      setToast('手动来源已删除');
      notifyDataChanged?.();
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '删除来源失败');
    } finally {
      setDeleting(false);
    }
  };

  const sources = data?.sources ?? [];
  const builtins = sources.filter((source) => source.origin === 'builtin');
  const manuals = sources.filter((source) => source.origin === 'manual');
  const citations = data?.citations ?? [];

  return (
    <div className="ag-business ag-pha-sources-page" data-testid="angelica-sources-page">
      <header className="ag-business-head">
        <div>
          <span className="ag-module-eyebrow">REFERENCE LIBRARY</span>
          <h2 className="ag-health-title">来源库</h2>
          <p className="ag-health-subtitle">
            只允许从已登记来源检索和引用；内置来源可停用，手动来源可编辑或删除。
          </p>
        </div>
        <div className="ag-business-actions">
          <button type="button" className="ag-text-button" onClick={refresh} disabled={loading}>
            {loading ? '读取中…' : '刷新'}
          </button>
          <button
            type="button"
            className="ag-button-primary"
            onClick={() => setModalSource('new')}
            data-testid="angelica-source-add"
          >
            添加来源
          </button>
        </div>
      </header>

      {error ? (
        <div className="ag-error-card" role="alert">
          <span>{error}</span>
          <button type="button" className="ag-text-button" onClick={refresh}>
            重试
          </button>
        </div>
      ) : null}

      <div className="ag-pha-note" role="status">
        来源类型是检索入口，不是“结论正确”的保证。回答中出现的链接必须来自本页已启用的来源；手动来源会标记为“手动添加”，不会伪装成内置来源。
      </div>

      <section className="ag-pha-section" aria-labelledby="ag-pha-built-in-sources">
        <div className="ag-pha-section-head">
          <div>
            <span className="ag-module-eyebrow">BUILT-IN</span>
            <h3 id="ag-pha-built-in-sources" className="ag-pha-section-title">
              内置权威来源
            </h3>
          </div>
          <span className="ag-pill ag-pill--muted">{builtins.length} 个</span>
        </div>
        {builtins.length > 0 ? (
          <div className="ag-pha-source-grid">
            {builtins.map((source) => (
              <SourceCard
                key={source.id}
                source={source}
                toggling={togglingId === source.id}
                onToggle={() => void handleToggle(source)}
                onEdit={() => undefined}
                onDelete={() => undefined}
              />
            ))}
          </div>
        ) : (
          <p className="ag-pha-empty-copy">{loading ? '正在读取内置来源…' : '没有内置来源。'}</p>
        )}
      </section>

      <section className="ag-pha-section" aria-labelledby="ag-pha-manual-sources">
        <div className="ag-pha-section-head">
          <div>
            <span className="ag-module-eyebrow">MANUAL</span>
            <h3 id="ag-pha-manual-sources" className="ag-pha-section-title">
              手动添加的来源
            </h3>
          </div>
          <span className="ag-pill ag-pill--muted">{manuals.length} 个</span>
        </div>
        {manuals.length > 0 ? (
          <div className="ag-pha-source-grid">
            {manuals.map((source) => (
              <SourceCard
                key={source.id}
                source={source}
                toggling={togglingId === source.id}
                onToggle={() => void handleToggle(source)}
                onEdit={() => setModalSource(source)}
                onDelete={() => setDeleteTarget(source)}
              />
            ))}
          </div>
        ) : (
          <div className="ag-pha-empty-panel">
            <p className="ag-pha-empty-copy">还没有手动来源。可以添加默沙东诊疗手册等具体页面或站点。</p>
            <button
              type="button"
              className="ag-text-button"
              onClick={() => setModalSource('new')}
              data-testid="angelica-source-add-empty"
            >
              添加第一个来源
            </button>
          </div>
        )}
      </section>

      <section className="ag-pha-section" aria-labelledby="ag-pha-recent-citations">
        <div className="ag-pha-section-head">
          <div>
            <span className="ag-module-eyebrow">RECENT CITATIONS</span>
            <h3 id="ag-pha-recent-citations" className="ag-pha-section-title">
              最近引用
            </h3>
          </div>
          <span className="ag-pill ag-pill--muted">{citations.length} 条</span>
        </div>
        {citations.length > 0 ? (
          <ul className="ag-pha-citation-list">
            {citations.map((citation) => (
              <li key={citation.id} className="ag-pha-citation-row">
                <span className="ag-pha-citation-title">{citation.title}</span>
                <span className="ag-pha-citation-meta">
                  {citation.organization} · {sourceTypeLabel(citation.sourceType)} ·{' '}
                  {ORIGIN_LABELS[citation.origin]} · {formatIso(citation.accessedAt)}
                </span>
                <a
                  className="ag-pha-citation-link"
                  href={citation.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  打开来源
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ag-pha-empty-copy">
            {loading ? '正在读取引用记录…' : '还没有引用。Salvia 成功查证来源后，引用会记录在这里。'}
          </p>
        )}
      </section>

      {modalSource !== null ? (
        <SourceFormModal
          api={api}
          editSource={modalSource === 'new' ? null : modalSource}
          onClose={() => setModalSource(null)}
          onSaved={() => {
            setModalSource(null);
            setToast('来源已保存');
            notifyDataChanged?.();
            refresh();
          }}
        />
      ) : null}

      {deleteTarget ? (
        <Modal
          title="删除手动来源"
          eyebrow="REFERENCE SOURCE"
          onClose={() => {
            if (!deleting) setDeleteTarget(null);
          }}
          testId="angelica-source-delete-modal"
        >
          <p className="ag-pha-modal-copy">
            确定删除“{deleteTarget.title}”吗？删除后，Salvia 将无法再从这一来源检索或引用。
          </p>
          <div className="ag-form-actions">
            <button
              type="button"
              className="ag-text-button"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              取消
            </button>
            <button
              type="button"
              className="ag-button-primary ag-pha-danger-button"
              onClick={() => void handleDelete()}
              disabled={deleting}
              data-testid="angelica-source-delete-confirm"
            >
              {deleting ? '删除中…' : '删除来源'}
            </button>
          </div>
        </Modal>
      ) : null}

      {toast ? (
        <div className="ag-toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
