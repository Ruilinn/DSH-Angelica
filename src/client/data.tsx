import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AngelicaApi,
  AngelicaConceptDetail,
  AngelicaConceptList,
  AngelicaObservationList,
  AngelicaStatus,
} from './api.js';
import type { PageProps } from './registry.js';
import {
  DOMAIN_LABELS,
  GRANULARITY_LABELS,
  SOURCE_LABELS,
  formatAgg,
  formatIso,
  formatNumber,
  formatSnapshotMode,
  formatTimestamp,
  formatValueWithUnit,
  labelFor,
} from './format.js';

const PAGE_SIZE = 20;

const STATUS_LABELS: Record<string, string> = {
  active: '已启用',
  pending: '待审核',
  retired: '已停用',
};

const VALUE_KIND_LABELS: Record<string, string> = {
  continuous: '连续数值',
  count: '计数',
  event: '事件',
  interval: '区间',
};

type TimeRangeId = 'all' | '7' | '30' | '90';
type SortDir = 'asc' | 'desc';

const TIME_RANGES: Array<{ id: TimeRangeId; label: string }> = [
  { id: 'all', label: '全部时间' },
  { id: '7', label: '最近 7 天' },
  { id: '30', label: '最近 30 天' },
  { id: '90', label: '最近 90 天' },
];

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  );
}

function timestampOrDash(
  seconds: number | null,
  timezone?: string,
  mode: 'short' | 'full' = 'short',
): string {
  return seconds === null ? '—' : formatTimestamp(seconds, timezone, mode);
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="7" cy="7" r="4.25" stroke="currentColor" strokeWidth="1.4" />
      <path d="M10.2 10.2l3.1 3.1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon({ open = false }: { open?: boolean }) {
  return (
    <svg
      className={open ? 'ag-chevron is-open' : 'ag-chevron'}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 6l4 4 4-4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4 4l8 8M12 4l-8 8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SortGlyph({ direction }: { direction: SortDir | 'none' }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={`ag-sort-glyph is-${direction}`}
    >
      {direction === 'none' ? (
        <>
          <path d="M5 6.5L8 3.5l3 3" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 9.5l3 3 3-3" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : direction === 'asc' ? (
        <path d="M8 3.5l3.5 4h-7L8 3.5Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
      ) : (
        <path d="M8 12.5l3.5-4h-7l3.5 4Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
      )}
    </svg>
  );
}

function ConceptStatusPill({ status }: { status: string }) {
  return (
    <span className={`ag-status-pill is-${status}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

function DataErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="ag-data-error" role="alert">
      <span>加载失败：{message}</span>
      <button type="button" className="ag-text-button" onClick={onRetry}>
        重试
      </button>
    </div>
  );
}

function Pager({
  total,
  page,
  totalPages,
  loading,
  noun,
  prevTestId,
  nextTestId,
  onPage,
}: {
  total: number;
  page: number;
  totalPages: number;
  loading: boolean;
  noun: string;
  prevTestId: string;
  nextTestId: string;
  onPage: (page: number) => void;
}) {
  return (
    <div className="ag-pager">
      <span className="ag-pager-summary">
        共 {formatNumber(total, 0)} {noun} · 第 {page} / {totalPages} 页
      </span>
      <div className="ag-pager-actions">
        <button
          type="button"
          className="ag-page-button"
          data-testid={prevTestId}
          disabled={loading || page <= 1}
          onClick={() => onPage(page - 1)}
        >
          上一页
        </button>
        <button
          type="button"
          className="ag-page-button"
          data-testid={nextTestId}
          disabled={loading || page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          下一页
        </button>
      </div>
    </div>
  );
}

function ConceptDrawer({
  api,
  conceptId,
  timezone,
  onClose,
  onViewObservations,
}: {
  api: AngelicaApi;
  conceptId: string;
  timezone?: string;
  onClose: () => void;
  onViewObservations: (conceptId: string) => void;
}) {
  const [detail, setDetail] = useState<AngelicaConceptDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    setDetail(null);
    api
      .conceptDetail(conceptId, controller.signal)
      .then((result) => {
        if (!active) return;
        setDetail(result);
        setLoading(false);
      })
      .catch((fetchError: unknown) => {
        if (!active || isAbortError(fetchError)) return;
        setError(formatError(fetchError));
        setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, conceptId, reloadToken]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="ag-drawer-backdrop" onClick={onClose}>
      <aside
        className="ag-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="angelica-concept-drawer-title"
        data-testid="angelica-concept-detail"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="ag-drawer-header">
          <div>
            <span className="ag-module-eyebrow">CONCEPT</span>
            <h2 id="angelica-concept-drawer-title">{detail?.concept.name ?? '概念详情'}</h2>
          </div>
          <button
            type="button"
            className="ag-drawer-close"
            aria-label="关闭概念详情"
            data-testid="angelica-concept-detail-close"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </header>
        <div className="ag-drawer-body">
          {loading && !detail ? (
            <div className="ag-data-loading">
              <span className="ag-spinner" aria-hidden="true" />
              正在加载概念详情
            </div>
          ) : null}
          {error && !detail ? (
            <DataErrorBanner message={error} onRetry={() => setReloadToken((value) => value + 1)} />
          ) : null}
          {detail ? (
            <>
              <div className="ag-drawer-identity">
                <code className="ag-concept-id">{detail.concept.id}</code>
                <ConceptStatusPill status={detail.concept.status} />
              </div>
              <div className="ag-detail-grid ag-concept-detail-grid">
                <div>
                  <span className="ag-detail-key">名称</span>
                  <span className="ag-detail-value">{detail.concept.name}</span>
                </div>
                <div>
                  <span className="ag-detail-key">领域</span>
                  <span className="ag-detail-value">{labelFor(DOMAIN_LABELS, detail.concept.domain)}</span>
                </div>
                <div>
                  <span className="ag-detail-key">分组</span>
                  <span className="ag-detail-value">{detail.concept.groupName ?? '—'}</span>
                </div>
                <div>
                  <span className="ag-detail-key">单位</span>
                  <span className="ag-detail-value">{detail.concept.unit}</span>
                </div>
                <div>
                  <span className="ag-detail-key">数值类型</span>
                  <span className="ag-detail-value">
                    {VALUE_KIND_LABELS[detail.concept.valueKind] ?? detail.concept.valueKind}
                  </span>
                </div>
                <div>
                  <span className="ag-detail-key">聚合方式</span>
                  <span className="ag-detail-value">{formatAgg(detail.concept.agg)}</span>
                </div>
                <div>
                  <span className="ag-detail-key">观测数</span>
                  <span className="ag-detail-value">{formatNumber(detail.concept.observationCount, 0)} 条</span>
                </div>
                <div>
                  <span className="ag-detail-key">首次观测</span>
                  <span className="ag-detail-value">
                    {timestampOrDash(detail.concept.firstObservationTs, timezone, 'full')}
                  </span>
                </div>
                <div>
                  <span className="ag-detail-key">最近观测</span>
                  <span className="ag-detail-value">
                    {timestampOrDash(detail.concept.lastObservationTs, timezone, 'full')}
                  </span>
                </div>
                <div>
                  <span className="ag-detail-key">参考范围</span>
                  <span className="ag-detail-value">{detail.concept.refRange ?? '—'}</span>
                </div>
                {detail.concept.notes ? (
                  <div className="ag-detail-note">
                    <span className="ag-detail-key">备注</span>
                    <span className="ag-detail-value">{detail.concept.notes}</span>
                  </div>
                ) : null}
              </div>
              <section className="ag-drawer-section">
                <h3>别名</h3>
                {detail.aliases.length > 0 ? (
                  <ul className="ag-alias-list">
                    {detail.aliases.map((alias) => (
                      <li key={alias.alias} className="ag-alias-pill">
                        {alias.alias}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="ag-drawer-muted">暂无别名</p>
                )}
              </section>
              <section className="ag-drawer-section">
                <h3>已观测来源</h3>
                {detail.observedSources.length > 0 ? (
                  <ul className="ag-source-list">
                    {detail.observedSources.map((source) => (
                      <li key={source.id}>
                        <span className="ag-source-pill">{labelFor(SOURCE_LABELS, source.id)}</span>
                        <span className="ag-drawer-source-count">
                          {formatNumber(source.observations, 0)} 条 · 优先级 {source.priority}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="ag-drawer-muted">还没有观测数据</p>
                )}
              </section>
              <div className="ag-drawer-actions">
                <button
                  type="button"
                  className="ag-button-primary"
                  data-testid="angelica-concept-view-observations"
                  onClick={() => onViewObservations(detail.concept.id)}
                >
                  查看该概念的观测
                </button>
              </div>
            </>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

function ConceptBrowser({
  api,
  timezone,
  onViewObservations,
}: {
  api: AngelicaApi;
  timezone?: string;
  onViewObservations: (conceptId: string) => void;
}) {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [domain, setDomain] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('name');
  const [order, setOrder] = useState<SortDir>('asc');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<AngelicaConceptList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    api
      .concepts(
        {
          query: search || undefined,
          domain: domain || undefined,
          status: status || undefined,
          sort,
          order,
          page,
          pageSize: PAGE_SIZE,
        },
        controller.signal,
      )
      .then((result) => {
        if (!active) return;
        setList(result);
        setLoading(false);
        if (result.page !== page) setPage(result.page);
      })
      .catch((fetchError: unknown) => {
        if (!active || isAbortError(fetchError)) return;
        setError(formatError(fetchError));
        setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, search, domain, status, sort, order, page, reloadToken]);

  const closeDrawer = useCallback(() => setDetailId(null), []);

  const toggleSort = (nextSort: string): void => {
    if (sort === nextSort) {
      setOrder((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSort(nextSort);
      setOrder(nextSort === 'observations' || nextSort === 'priority' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const resetFilters = (): void => {
    setSearchInput('');
    setSearch('');
    setDomain('');
    setStatus('');
    setPage(1);
  };

  const sortAria = (key: string): 'ascending' | 'descending' | 'none' =>
    sort === key ? (order === 'asc' ? 'ascending' : 'descending') : 'none';
  const filtered = search.length > 0 || domain.length > 0 || status.length > 0;
  const domains = list?.facets.domains ?? [];
  const statuses = list?.facets.statuses ?? [];

  return (
    <>
      <div className="ag-data-toolbar" role="search" aria-label="筛选概念">
        <label className="ag-search-box ag-search-box--wide">
          <SearchIcon />
          <input
            className="ag-search-input"
            type="search"
            value={searchInput}
            maxLength={200}
            placeholder="搜索概念名称、ID、别名或备注"
            aria-label="搜索概念"
            data-testid="angelica-concept-search"
            onChange={(event) => {
              setSearchInput(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="ag-select-wrap">
          <span className="ag-visually-hidden">按领域筛选</span>
          <select
            className="ag-select"
            aria-label="按领域筛选"
            data-testid="angelica-concept-domain"
            value={domain}
            onChange={(event) => {
              setDomain(event.target.value);
              setPage(1);
            }}
          >
            <option value="">全部领域</option>
            {domains.map((item) => (
              <option key={item.domain} value={item.domain}>
                {labelFor(DOMAIN_LABELS, item.domain)} ({formatNumber(item.count, 0)})
              </option>
            ))}
          </select>
        </label>
        <label className="ag-select-wrap">
          <span className="ag-visually-hidden">按状态筛选</span>
          <select
            className="ag-select"
            aria-label="按状态筛选"
            data-testid="angelica-concept-status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">全部状态</option>
            {statuses.map((item) => (
              <option key={item.status} value={item.status}>
                {STATUS_LABELS[item.status] ?? item.status} ({formatNumber(item.count, 0)})
              </option>
            ))}
          </select>
        </label>
        {filtered ? (
          <button type="button" className="ag-text-button" onClick={resetFilters}>
            重置筛选
          </button>
        ) : null}
      </div>

      <div className="ag-data-meta">
        <span data-testid="angelica-concept-total">
          共 {formatNumber(list?.total ?? 0, 0)} 个概念
        </span>
        {loading ? (
          <span className="ag-data-loading-inline">
            <span className="ag-spinner" aria-hidden="true" />
            更新中
          </span>
        ) : null}
        <button
          type="button"
          className="ag-text-button"
          onClick={() => setReloadToken((value) => value + 1)}
          disabled={loading}
        >
          刷新
        </button>
      </div>

      {error ? (
        <DataErrorBanner message={error} onRetry={() => setReloadToken((value) => value + 1)} />
      ) : null}

      {!list && loading ? (
        <div className="ag-data-loading">
          <span className="ag-spinner" aria-hidden="true" />
          正在加载概念
        </div>
      ) : null}

      {list ? (
        <>
          <div className="ag-table-wrap ag-data-table-wrap" aria-busy={loading}>
            <table className="ag-table ag-data-table" aria-label="概念列表">
              <thead>
                <tr>
                  <th aria-sort={sortAria('name')}>
                    <button type="button" className="ag-sort-button" onClick={() => toggleSort('name')}>
                      概念
                      <SortGlyph direction={sort === 'name' ? order : 'none'} />
                    </button>
                  </th>
                  <th aria-sort={sortAria('domain')}>
                    <button type="button" className="ag-sort-button" onClick={() => toggleSort('domain')}>
                      领域 / 分组
                      <SortGlyph direction={sort === 'domain' ? order : 'none'} />
                    </button>
                  </th>
                  <th aria-sort={sortAria('unit')}>
                    <button type="button" className="ag-sort-button" onClick={() => toggleSort('unit')}>
                      单位
                      <SortGlyph direction={sort === 'unit' ? order : 'none'} />
                    </button>
                  </th>
                  <th aria-sort={sortAria('status')}>
                    <button type="button" className="ag-sort-button" onClick={() => toggleSort('status')}>
                      状态
                      <SortGlyph direction={sort === 'status' ? order : 'none'} />
                    </button>
                  </th>
                  <th className="ag-th-right" aria-sort={sortAria('observations')}>
                    <button type="button" className="ag-sort-button" onClick={() => toggleSort('observations')}>
                      观测数
                      <SortGlyph direction={sort === 'observations' ? order : 'none'} />
                    </button>
                  </th>
                  <th aria-sort={sortAria('priority')}>
                    <button type="button" className="ag-sort-button" onClick={() => toggleSort('priority')}>
                      主要来源
                      <SortGlyph direction={sort === 'priority' ? order : 'none'} />
                    </button>
                  </th>
                  <th className="ag-expand-header">
                    <span className="ag-visually-hidden">查看详情</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.items.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <div className="ag-empty-inline">没有匹配的概念。</div>
                    </td>
                  </tr>
                ) : (
                  list.items.map((item) => (
                    <tr
                      key={item.id}
                      className="ag-data-row"
                      data-testid="angelica-concept-row"
                      data-concept-id={item.id}
                      onClick={() => setDetailId(item.id)}
                    >
                      <td>
                        <div className="ag-concept-name">
                          <span className="ag-concept-display">{item.name}</span>
                          <code className="ag-concept-id">{item.id}</code>
                        </div>
                      </td>
                      <td>
                        <div className="ag-concept-domain">
                          <span>{labelFor(DOMAIN_LABELS, item.domain)}</span>
                          {item.groupName ? <span className="ag-subtle">{item.groupName}</span> : null}
                        </div>
                      </td>
                      <td>{item.unit}</td>
                      <td>
                        <ConceptStatusPill status={item.status} />
                      </td>
                      <td className="ag-value-cell">{formatNumber(item.observationCount, 0)}</td>
                      <td>
                        {item.topSource ? (
                          <div className="ag-top-source">
                            <span className="ag-source-pill">
                              {labelFor(SOURCE_LABELS, item.topSource.id)}
                            </span>
                            <span className="ag-subtle">{formatNumber(item.topSource.observations, 0)} 条</span>
                          </div>
                        ) : (
                          <span className="ag-muted">—</span>
                        )}
                      </td>
                      <td className="ag-expand-cell">
                        <button
                          type="button"
                          className="ag-text-button"
                          aria-label={`查看 ${item.name} 详情`}
                          data-testid="angelica-concept-open"
                          onClick={(event) => {
                            event.stopPropagation();
                            setDetailId(item.id);
                          }}
                        >
                          详情
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {list.total > 0 ? (
            <Pager
              total={list.total}
              page={list.page}
              totalPages={list.totalPages}
              loading={loading}
              noun="个概念"
              prevTestId="angelica-concepts-prev"
              nextTestId="angelica-concepts-next"
              onPage={setPage}
            />
          ) : null}
        </>
      ) : null}

      {detailId ? (
        <ConceptDrawer
          api={api}
          conceptId={detailId}
          timezone={timezone}
          onClose={closeDrawer}
          onViewObservations={onViewObservations}
        />
      ) : null}
    </>
  );
}

function ObservationBrowser({
  api,
  timezone,
  initialConceptId,
}: {
  api: AngelicaApi;
  timezone?: string;
  initialConceptId?: string;
}) {
  const [concept, setConcept] = useState(initialConceptId ?? '');
  const [source, setSource] = useState('');
  const [granularity, setGranularity] = useState('');
  const [range, setRange] = useState<TimeRangeId>('all');
  const [page, setPage] = useState(1);
  const [list, setList] = useState<AngelicaObservationList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const start = useMemo(() => {
    if (range === 'all') return undefined;
    return Math.floor(Date.now() / 1000) - Number(range) * 86400;
  }, [range]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);
    api
      .observations(
        {
          concept: concept || undefined,
          source: source || undefined,
          granularity: granularity || undefined,
          start,
          page,
          pageSize: PAGE_SIZE,
        },
        controller.signal,
      )
      .then((result) => {
        if (!active) return;
        setList(result);
        setLoading(false);
        if (result.page !== page) setPage(result.page);
      })
      .catch((fetchError: unknown) => {
        if (!active || isAbortError(fetchError)) return;
        setError(formatError(fetchError));
        setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, concept, source, granularity, start, page, reloadToken]);

  const concepts = list?.facets.concepts ?? [];
  const sources = list?.facets.sources ?? [];
  const granularities = list?.facets.granularities ?? [];
  const filtered = concept.length > 0 || source.length > 0 || granularity.length > 0 || range !== 'all';

  const resetFilters = (): void => {
    setConcept('');
    setSource('');
    setGranularity('');
    setRange('all');
    setPage(1);
  };

  return (
    <>
      <div className="ag-data-toolbar" role="search" aria-label="筛选观测">
        <label className="ag-select-wrap">
          <span className="ag-visually-hidden">按概念筛选观测</span>
          <select
            className="ag-select"
            aria-label="按概念筛选观测"
            data-testid="angelica-observation-concept"
            value={concept}
            onChange={(event) => {
              setConcept(event.target.value);
              setPage(1);
            }}
          >
            <option value="">全部概念</option>
            {concept && !concepts.some((item) => item.id === concept) ? (
              <option value={concept}>{concept}</option>
            ) : null}
            {concepts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({formatNumber(item.observations, 0)})
              </option>
            ))}
          </select>
        </label>
        <label className="ag-select-wrap">
          <span className="ag-visually-hidden">按来源筛选观测</span>
          <select
            className="ag-select"
            aria-label="按来源筛选观测"
            data-testid="angelica-observation-source"
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              setPage(1);
            }}
          >
            <option value="">全部来源</option>
            {sources.map((item) => (
              <option key={item.id} value={item.id}>
                {labelFor(SOURCE_LABELS, item.id)} ({formatNumber(item.observations, 0)})
              </option>
            ))}
          </select>
        </label>
        <label className="ag-select-wrap">
          <span className="ag-visually-hidden">按粒度筛选观测</span>
          <select
            className="ag-select"
            aria-label="按粒度筛选观测"
            data-testid="angelica-observation-granularity"
            value={granularity}
            onChange={(event) => {
              setGranularity(event.target.value);
              setPage(1);
            }}
          >
            <option value="">全部粒度</option>
            {granularities.map((item) => (
              <option key={item.granularity} value={item.granularity}>
                {labelFor(GRANULARITY_LABELS, item.granularity)} ({formatNumber(item.observations, 0)})
              </option>
            ))}
          </select>
        </label>
        <label className="ag-select-wrap">
          <span className="ag-visually-hidden">时间范围</span>
          <select
            className="ag-select"
            aria-label="时间范围"
            data-testid="angelica-observation-range"
            value={range}
            onChange={(event) => {
              setRange(event.target.value as TimeRangeId);
              setPage(1);
            }}
          >
            {TIME_RANGES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        {filtered ? (
          <button type="button" className="ag-text-button" onClick={resetFilters}>
            重置筛选
          </button>
        ) : null}
      </div>

      <div className="ag-data-meta">
        <span data-testid="angelica-observation-total">
          共 {formatNumber(list?.total ?? 0, 0)} 条观测
        </span>
        {loading ? (
          <span className="ag-data-loading-inline">
            <span className="ag-spinner" aria-hidden="true" />
            更新中
          </span>
        ) : null}
        <button
          type="button"
          className="ag-text-button"
          onClick={() => setReloadToken((value) => value + 1)}
          disabled={loading}
        >
          刷新
        </button>
      </div>

      {error ? (
        <DataErrorBanner message={error} onRetry={() => setReloadToken((value) => value + 1)} />
      ) : null}

      {!list && loading ? (
        <div className="ag-data-loading">
          <span className="ag-spinner" aria-hidden="true" />
          正在加载观测
        </div>
      ) : null}

      {list ? (
        <>
          <div className="ag-table-wrap ag-data-table-wrap" aria-busy={loading}>
            <table className="ag-table ag-data-table ag-observation-table" aria-label="观测列表">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>概念</th>
                  <th className="ag-th-right">数值</th>
                  <th>来源</th>
                  <th>粒度</th>
                  <th className="ag-expand-header">
                    <span className="ag-visually-hidden">展开明细</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.items.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <div className="ag-empty-inline">没有匹配的观测。</div>
                    </td>
                  </tr>
                ) : (
                  list.items.map((item) => {
                    const expanded = expandedId === item.id;
                    return (
                      <FragmentableObservation
                        key={item.id}
                        item={item}
                        expanded={expanded}
                        timezone={timezone}
                        onToggle={() => setExpandedId(expanded ? null : item.id)}
                      />
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {list.total > 0 ? (
            <Pager
              total={list.total}
              page={list.page}
              totalPages={list.totalPages}
              loading={loading}
              noun="条观测"
              prevTestId="angelica-observations-prev"
              nextTestId="angelica-observations-next"
              onPage={setPage}
            />
          ) : null}
        </>
      ) : null}
    </>
  );
}

function FragmentableObservation({
  item,
  expanded,
  timezone,
  onToggle,
}: {
  item: AngelicaObservationList['items'][number];
  expanded: boolean;
  timezone?: string;
  onToggle: () => void;
}) {
  return (
    <>
      <tr
        className={expanded ? 'ag-observation-row is-expanded' : 'ag-observation-row'}
        data-testid="angelica-observation-row"
        data-observation-id={item.id}
        onClick={onToggle}
      >
        <td className="ag-time-cell">{formatTimestamp(item.ts, timezone)}</td>
        <td>
          <div className="ag-concept-name">
            <span className="ag-concept-display">{item.conceptName ?? item.conceptId}</span>
            <code className="ag-concept-id">{item.conceptId}</code>
          </div>
        </td>
        <td className="ag-value-cell">{formatValueWithUnit(item.value, item.unit, item.valueText)}</td>
        <td>
          <span className="ag-source-pill">{labelFor(SOURCE_LABELS, item.source)}</span>
        </td>
        <td>{labelFor(GRANULARITY_LABELS, item.granularity)}</td>
        <td className="ag-expand-cell">
          <button
            type="button"
            className="ag-expand-button"
            aria-expanded={expanded}
            aria-label={expanded ? '收起观测详情' : '展开观测详情'}
            data-testid="angelica-observation-expand"
            onClick={(event) => {
              event.stopPropagation();
              onToggle();
            }}
          >
            <ChevronIcon open={expanded} />
          </button>
        </td>
      </tr>
      {expanded ? (
        <tr className="ag-detail-row">
          <td colSpan={6}>
            <div className="ag-detail-grid">
              <div>
                <span className="ag-detail-key">记录 ID</span>
                <span className="ag-detail-value">{item.id}</span>
              </div>
              <div>
                <span className="ag-detail-key">概念 ID</span>
                <span className="ag-detail-value">{item.conceptId}</span>
              </div>
              <div>
                <span className="ag-detail-key">时间</span>
                <span className="ag-detail-value">{formatTimestamp(item.ts, timezone, 'full')}</span>
              </div>
              <div>
                <span className="ag-detail-key">结束时间</span>
                <span className="ag-detail-value">{timestampOrDash(item.endTs, timezone, 'full')}</span>
              </div>
              <div>
                <span className="ag-detail-key">来源</span>
                <span className="ag-detail-value">{labelFor(SOURCE_LABELS, item.source)}</span>
              </div>
              <div>
                <span className="ag-detail-key">粒度</span>
                <span className="ag-detail-value">
                  {labelFor(GRANULARITY_LABELS, item.granularity)}
                </span>
              </div>
              <div>
                <span className="ag-detail-key">设备</span>
                <span className="ag-detail-value">{item.device ?? '—'}</span>
              </div>
              <div>
                <span className="ag-detail-key">批次</span>
                <span className="ag-detail-value">{item.batchId ?? '—'}</span>
              </div>
              <div>
                <span className="ag-detail-key">记录单位</span>
                <span className="ag-detail-value">{item.unitRecorded ?? '—'}</span>
              </div>
              <div>
                <span className="ag-detail-key">文本值</span>
                <span className="ag-detail-value">{item.valueText ?? '—'}</span>
              </div>
              {item.notes ? (
                <div className="ag-detail-note">
                  <span className="ag-detail-key">备注</span>
                  <span className="ag-detail-value">{item.notes}</span>
                </div>
              ) : null}
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}

export function DataPage({ api, ping }: PageProps) {
  const [tab, setTab] = useState<'concepts' | 'observations'>('concepts');
  const [observationTarget, setObservationTarget] = useState<string | undefined>(undefined);
  const [timezone, setTimezone] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<AngelicaStatus | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    api
      .status(controller.signal)
      .then((result) => {
        if (!active) return;
        setTimezone(result.timezone);
        setStatus(result);
      })
      .catch(() => {
        // The browser timezone is a reasonable fallback if Host status is unavailable.
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api]);

  const openObservations = useCallback((conceptId: string): void => {
    setObservationTarget(conceptId);
    setTab('observations');
  }, []);

  const selectConceptsTab = (): void => {
    setTab('concepts');
    setObservationTarget(undefined);
  };

  const selectObservationsTab = (): void => {
    setTab('observations');
    setObservationTarget(undefined);
  };

  const counts = status?.counts;
  const coverage =
    counts && counts.conceptsActive > 0
      ? Math.round((counts.observedFeatures / counts.conceptsActive) * 100)
      : null;
  const lastSyncText = status
    ? status.lastSync
      ? formatIso(status.lastSync.at, status.timezone)
      : '尚无同步记录'
    : '读取中…';
  const lastBatchText = status?.lastBatch
    ? `最近批次 #${status.lastBatch.id} · ${
        SOURCE_LABELS[status.lastBatch.source] ?? status.lastBatch.source
      } · ${formatSnapshotMode(status.lastBatch.meta?.mode ?? status.docker.lastSnapshotMode)} · 读取 ${formatNumber(
        status.lastBatch.meta?.rowsRead ?? 0,
        0,
      )} · 新增 ${formatNumber(status.lastBatch.meta?.inserted ?? 0, 0)}`
    : '暂无导入批次';

  return (
    <div className="ag-data-page" data-testid="angelica-data-page">
      <section className="ag-module ag-module--data">
        <header className="ag-module-header">
          <div className="ag-module-heading">
            <span className="ag-module-eyebrow">DATA</span>
            <h2 className="ag-module-title">全部数据</h2>
          </div>
          <div className="ag-module-tools">
            <div className="ag-segmented" role="tablist" aria-label="全部数据视图">
              <button
                type="button"
                role="tab"
                id="angelica-data-tab-concepts"
                aria-selected={tab === 'concepts'}
                aria-controls="angelica-data-panel"
                className={tab === 'concepts' ? 'ag-segmented-button is-active' : 'ag-segmented-button'}
                data-testid="angelica-data-tab-concepts"
                onClick={selectConceptsTab}
              >
                概念
              </button>
              <button
                type="button"
                role="tab"
                id="angelica-data-tab-observations"
                aria-selected={tab === 'observations'}
                aria-controls="angelica-data-panel"
                className={tab === 'observations' ? 'ag-segmented-button is-active' : 'ag-segmented-button'}
                data-testid="angelica-data-tab-observations"
                onClick={selectObservationsTab}
              >
                观测
              </button>
            </div>
          </div>
        </header>
        <div
          className="ag-module-body"
          id="angelica-data-panel"
          role="tabpanel"
          aria-labelledby={
            tab === 'concepts' ? 'angelica-data-tab-concepts' : 'angelica-data-tab-observations'
          }
        >
          <div className="ag-data-globals" data-testid="angelica-data-globals">
            <div className="ag-data-global-grid">
              <div className="ag-data-global-card">
                <span className="ag-data-global-label">启用概念</span>
                <strong className="ag-data-global-value">
                  {counts ? formatNumber(counts.conceptsActive, 0) : '—'}
                </strong>
              </div>
              <div className="ag-data-global-card">
                <span className="ag-data-global-label">有观测指标</span>
                <strong className="ag-data-global-value">
                  {counts ? formatNumber(counts.observedFeatures, 0) : '—'}
                </strong>
              </div>
              <div className="ag-data-global-card">
                <span className="ag-data-global-label">有观测占比</span>
                <strong className="ag-data-global-value">
                  {coverage === null ? '—' : `${coverage}%`}
                </strong>
              </div>
              <div className="ag-data-global-card">
                <span className="ag-data-global-label">观测总数</span>
                <strong className="ag-data-global-value">
                  {counts ? formatNumber(counts.observations, 0) : '—'}
                </strong>
              </div>
              <div className="ag-data-global-card">
                <span className="ag-data-global-label">数据来源</span>
                <strong className="ag-data-global-value">
                  {counts ? formatNumber(counts.sources, 0) : '—'}
                </strong>
              </div>
              <div className="ag-data-global-card">
                <span className="ag-data-global-label">导入批次</span>
                <strong className="ag-data-global-value">
                  {counts ? formatNumber(counts.importBatches, 0) : '—'}
                </strong>
              </div>
            </div>
            <div className="ag-data-global-foot">
              <span>最近同步：{lastSyncText}</span>
              <span>{lastBatchText}</span>
            </div>
          </div>
          {tab === 'concepts' ? (
            <ConceptBrowser
              api={api}
              timezone={timezone}
              onViewObservations={openObservations}
            />
          ) : (
            <ObservationBrowser
              key={observationTarget ?? 'all'}
              api={api}
              timezone={timezone}
              initialConceptId={observationTarget}
            />
          )}
        </div>
      </section>
      <footer className="ag-footnote">
        <span>Host schema v{ping?.schemaVersion ?? '—'}</span>
      </footer>
    </div>
  );
}
