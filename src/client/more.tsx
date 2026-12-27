import type { PageProps } from './registry.js';

export function MorePage({ navigate, morePages }: PageProps) {
  const extensions = morePages ?? [];

  return (
    <div className="ag-business ag-more-page" data-testid="angelica-more-page">
      <header className="ag-business-head">
        <div>
          <span className="ag-module-eyebrow">EXTENSIONS</span>
          <h2 className="ag-health-title">更多</h2>
          <p className="ag-health-subtitle">扩展页面与后续模块在这里统一进入</p>
        </div>
      </header>

      <div className="ag-more-note" role="status">
        更多目录只挂载注册表里的扩展页；未接入的能力不会被展示成示例数据。
      </div>

      {extensions.length > 0 ? (
        <div className="ag-more-grid">
          {extensions.map((page) => {
            const Icon = page.icon;
            return (
              <button
                key={page.id}
                type="button"
                className="ag-more-card"
                onClick={() => navigate?.(page.id)}
                data-testid={`angelica-more-${page.id}`}
              >
                <span className="ag-more-icon" aria-hidden="true">
                  {Icon ? <Icon size={20} /> : page.title.slice(0, 1)}
                </span>
                <span className="ag-more-copy">
                  <span className="ag-more-title">{page.title}</span>
                  <span className="ag-more-description">
                    {page.description ?? '扩展页面'}
                  </span>
                </span>
                <span className="ag-more-arrow" aria-hidden="true">
                  ›
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="ag-module">
          <p className="ag-module-caption">还没有注册扩展页面。</p>
        </div>
      )}

      <p className="ag-more-footnote">
        扩展页面通过 <code>registerPage()</code> 注册。PHA 概览已经放到主导航第一位；来源库、健康记忆与健康周报可以从这里管理，环境健康仍会在接入真实 API 后出现。
      </p>
    </div>
  );
}
