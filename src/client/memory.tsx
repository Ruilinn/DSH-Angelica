import { useEffect, useState, type FormEvent } from 'react';
import type {
  AngelicaApi,
  AngelicaMemoryCategory,
  AngelicaMemoryEntry,
  AngelicaMemoryInput,
  AngelicaMemoryUpdate,
} from './api.js';
import { formatIso } from './format.js';
import type { PageProps } from './registry.js';
import { Modal } from './ui.js';

const MEMORY_CATEGORY_LABELS: Record<AngelicaMemoryCategory, string> = {
  recent_status: '近期状态',
  habit: '生活习惯',
  preference: '偏好',
  barrier: '阻碍因素',
};

const MEMORY_CATEGORY_OPTIONS: ReadonlyArray<{
  value: AngelicaMemoryCategory;
  label: string;
}> = [
  { value: 'recent_status', label: '近期状态' },
  { value: 'habit', label: '生活习惯' },
  { value: 'preference', label: '偏好' },
  { value: 'barrier', label: '阻碍因素' },
];

const MEMORY_TTL_HINT = '默认保留：近期状态 30 天、习惯 90 天、偏好与阻碍 180 天；最长 365 天。';

interface MemoryFormModalProps {
  api: AngelicaApi;
  editEntry: AngelicaMemoryEntry | null;
  onClose: () => void;
  onSaved: () => void;
}

function MemoryFormModal({ api, editEntry, onClose, onSaved }: MemoryFormModalProps) {
  const [category, setCategory] = useState<AngelicaMemoryCategory>(
    editEntry?.category ?? 'recent_status',
  );
  const [summary, setSummary] = useState(editEntry?.summary ?? '');
  const [details, setDetails] = useState(editEntry?.details ?? '');
  const [ttlDays, setTtlDays] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (saving) return;
    try {
      const cleanSummary = summary.trim();
      if (!cleanSummary) throw new Error('请填写记忆摘要');
      if (cleanSummary.length > 240) throw new Error('记忆摘要不能超过 240 个字符');
      if (details.trim().length > 1200) throw new Error('补充说明不能超过 1200 个字符');
      let parsedTtl: number | null = null;
      if (ttlDays.trim() !== '') {
        const value = Number(ttlDays);
        if (!Number.isInteger(value) || value < 1 || value > 365) {
          throw new Error('保留天数应为 1 到 365 的整数');
        }
        parsedTtl = value;
      }
      const payload: AngelicaMemoryInput = {
        category,
        summary: cleanSummary,
        details: details.trim() || null,
        ...(parsedTtl === null ? {} : { ttlDays: parsedTtl }),
      };
      setSaving(true);
      setError(null);
      if (editEntry) {
        await api.updateMemoryEntry(editEntry.id, payload as AngelicaMemoryUpdate);
      } else {
        await api.createMemoryEntry(payload);
      }
      onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '保存记忆失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={editEntry ? '编辑健康记忆' : '添加健康记忆'}
      eyebrow="HEALTH MEMORY"
      onClose={onClose}
      testId="angelica-memory-modal"
    >
      <form className="ag-business-form" onSubmit={(event) => void handleSubmit(event)}>
        <label className="ag-form-field">
          <span>记忆类别</span>
          <select
            className="ag-select"
            value={category}
            onChange={(event) => setCategory(event.target.value as AngelicaMemoryCategory)}
            data-testid="angelica-memory-category"
          >
            {MEMORY_CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="ag-form-field">
          <span>摘要</span>
          <input
            className="ag-input"
            required
            maxLength={240}
            value={summary}
            placeholder="例如：最近一周晚上常超过十二点才睡"
            onChange={(event) => setSummary(event.target.value)}
            data-testid="angelica-memory-summary"
          />
        </label>
        <label className="ag-form-field">
          <span>补充说明（可选）</span>
          <textarea
            className="ag-input ag-textarea"
            rows={4}
            maxLength={1200}
            value={details}
            placeholder="只补充解读所需的背景，不要重复录入原始观测值。"
            onChange={(event) => setDetails(event.target.value)}
            data-testid="angelica-memory-details"
          />
        </label>
        <label className="ag-form-field">
          <span>保留天数（可选）</span>
          <input
            className="ag-input"
            type="number"
            inputMode="numeric"
            min={1}
            max={365}
            step={1}
            value={ttlDays}
            placeholder="留空则使用类别默认值"
            onChange={(event) => setTtlDays(event.target.value)}
            data-testid="angelica-memory-ttl"
          />
          <span className="ag-form-hint">
            {MEMORY_TTL_HINT} 修改类别但留空时，会按新类别重置有效期。
          </span>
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
            data-testid="angelica-memory-save"
          >
            {saving ? '正在保存…' : editEntry ? '保存修改' : '添加记忆'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function MemoryCard({
  entry,
  onEdit,
  onDelete,
}: {
  entry: AngelicaMemoryEntry;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <article
      className={`ag-pha-memory-card${entry.expired ? ' is-expired' : ''}`}
      data-testid={`angelica-memory-${entry.id}`}
    >
      <header className="ag-pha-memory-head">
        <div>
          <span className="ag-pill ag-pill--muted">{MEMORY_CATEGORY_LABELS[entry.category]}</span>
          <span className="ag-pill ag-pill--muted">
            {entry.source === 'agent' ? 'Angelica 自动保存' : '手动添加'}
          </span>
          {entry.expired ? <span className="ag-pill ag-pha-expired-pill">已过期</span> : null}
        </div>
        <div className="ag-pha-memory-actions">
          <button
            type="button"
            className="ag-text-button"
            onClick={onEdit}
            data-testid={`angelica-memory-edit-${entry.id}`}
          >
            编辑
          </button>
          <button
            type="button"
            className="ag-text-button ag-pha-danger"
            onClick={onDelete}
            data-testid={`angelica-memory-delete-${entry.id}`}
          >
            删除
          </button>
        </div>
      </header>
      <p className="ag-pha-memory-summary">{entry.summary}</p>
      {entry.details ? <p className="ag-pha-memory-details">{entry.details}</p> : null}
      <p className="ag-pha-memory-meta">
        {entry.expired ? '已过期于' : '有效至'} {formatIso(entry.expiresAt)} · 更新于{' '}
        {formatIso(entry.updatedAt)}
      </p>
    </article>
  );
}

export function MemoryPage({ api, notifyDataChanged }: PageProps) {
  const [entries, setEntries] = useState<AngelicaMemoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [includeExpired, setIncludeExpired] = useState(false);
  const [modalEntry, setModalEntry] = useState<AngelicaMemoryEntry | 'new' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AngelicaMemoryEntry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    api
      .memory(includeExpired, controller.signal)
      .then((value) => {
        if (!active) return;
        setEntries(value.entries);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof Error && caught.name === 'AbortError') return;
        setError(caught instanceof Error ? caught.message : '健康记忆读取失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, includeExpired, reloadTick]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refresh = (): void => {
    setReloadTick((value) => value + 1);
  };

  const handleDelete = async (): Promise<void> => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await api.deleteMemoryEntry(deleteTarget.id);
      setDeleteTarget(null);
      setToast('记忆已删除');
      notifyDataChanged?.();
      refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '删除记忆失败');
    } finally {
      setDeleting(false);
    }
  };

  const activeCount = entries.filter((entry) => !entry.expired).length;

  return (
    <div className="ag-business ag-pha-memory-page" data-testid="angelica-memory-page">
      <header className="ag-business-head">
        <div>
          <span className="ag-module-eyebrow">HEALTH MEMORY</span>
          <h2 className="ag-health-title">健康记忆</h2>
          <p className="ag-health-subtitle">
            只保存近期背景与习惯，不重复原始观测；每一条都可以编辑或删除。
          </p>
        </div>
        <div className="ag-business-actions">
          <button type="button" className="ag-text-button" onClick={refresh} disabled={loading}>
            {loading ? '读取中…' : '刷新'}
          </button>
          <button
            type="button"
            className="ag-button-primary"
            onClick={() => setModalEntry('new')}
            data-testid="angelica-memory-add"
          >
            添加记忆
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
        记忆只用于补充理解，不能替代真实观测。近期状态会自动过期；你会看到每一条的来源、有效期和最后更新时间。
      </div>

      <div className="ag-pha-memory-toolbar">
        <span className="ag-pha-memory-count">
          {loading ? '正在读取…' : `${activeCount} 条有效记忆${includeExpired ? `，共 ${entries.length} 条（含过期）` : ''}`}
        </span>
        <label className="ag-pha-check">
          <input
            type="checkbox"
            checked={includeExpired}
            onChange={(event) => setIncludeExpired(event.target.checked)}
            data-testid="angelica-memory-show-expired"
          />
          <span>显示已过期</span>
        </label>
      </div>

      {entries.length > 0 ? (
        <div className="ag-pha-memory-grid">
          {entries.map((entry) => (
            <MemoryCard
              key={entry.id}
              entry={entry}
              onEdit={() => setModalEntry(entry)}
              onDelete={() => setDeleteTarget(entry)}
            />
          ))}
        </div>
      ) : (
        <div className="ag-pha-empty-panel">
          <p className="ag-pha-empty-copy">
            {loading ? '正在读取健康记忆…' : '还没有健康记忆。一个近期状态、习惯或偏好都可以从一句话开始。'}
          </p>
          <button
            type="button"
            className="ag-text-button"
            onClick={() => setModalEntry('new')}
            data-testid="angelica-memory-add-empty"
          >
            添加第一条记忆
          </button>
        </div>
      )}

      {modalEntry !== null ? (
        <MemoryFormModal
          api={api}
          editEntry={modalEntry === 'new' ? null : modalEntry}
          onClose={() => setModalEntry(null)}
          onSaved={() => {
            setModalEntry(null);
            setToast('记忆已保存');
            notifyDataChanged?.();
            refresh();
          }}
        />
      ) : null}

      {deleteTarget ? (
        <Modal
          title="删除健康记忆"
          eyebrow="HEALTH MEMORY"
          onClose={() => {
            if (!deleting) setDeleteTarget(null);
          }}
          testId="angelica-memory-delete-modal"
        >
          <p className="ag-pha-modal-copy">
            确定删除这条记忆吗？删除后，Angelica 之后的对话不会再将这段背景带入理解。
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
              data-testid="angelica-memory-delete-confirm"
            >
              {deleting ? '删除中…' : '删除记忆'}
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
