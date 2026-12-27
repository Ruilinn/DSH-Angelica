import type { ReactNode } from 'react';

const INLINE_PATTERN = /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_)/;

type TableAlignment = 'left' | 'center' | 'right' | undefined;

function splitTableRow(line: string): string[] {
  let content = line.trim();
  if (content.startsWith('|')) content = content.slice(1);
  if (content.endsWith('|')) content = content.slice(0, -1);
  return content.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line);
  return (
    cells.length > 0 &&
    cells.every((cell) => /^:?-{3,}:?$/.test(cell.replace(/\s+/g, '')))
  );
}

function tableAlignment(cell: string): TableAlignment {
  const value = cell.trim();
  if (value.startsWith(':') && value.endsWith(':')) return 'center';
  if (value.endsWith(':')) return 'right';
  if (value.startsWith(':')) return 'left';
  return undefined;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = new RegExp(INLINE_PATTERN.source, 'g');
  let lastIndex = 0;
  let tokenIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${tokenIndex}`;
    if (token.startsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    lastIndex = match.index + token.length;
    tokenIndex += 1;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

/**
 * A deliberately small Markdown subset for coach replies. It renders React
 * nodes only (never raw HTML) so assistant text cannot inject markup.
 */
export function HealthCoachMarkdown({ text }: { text: string }): ReactNode {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let blockIndex = 0;

  const nextKey = (kind: string): string => `${kind}-${blockIndex++}`;

  const flushParagraph = (): void => {
    if (paragraph.length === 0) return;
    const key = nextKey('paragraph');
    blocks.push(
      <p className="ag-health-paragraph" key={key}>
        {renderInline(paragraph.join(' '), key)}
      </p>,
    );
    paragraph = [];
  };

  let index = 0;
  while (index < lines.length) {
    const line = lines[index]!;
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      flushParagraph();
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index]!.trim().startsWith('```')) {
        code.push(lines[index]!);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(
        <pre className="ag-health-code" key={nextKey('code')}>
          <code>{code.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(trimmed);
    if (heading) {
      flushParagraph();
      const key = nextKey('heading');
      blocks.push(
        <h3 className="ag-health-heading" key={key}>
          {renderInline(heading[1] ?? '', key)}
        </h3>,
      );
      index += 1;
      continue;
    }

    if (
      trimmed.includes('|') &&
      index + 1 < lines.length &&
      isTableSeparator(lines[index + 1]!)
    ) {
      flushParagraph();
      const header = splitTableRow(line);
      const alignments = splitTableRow(lines[index + 1]!).map(tableAlignment);
      const rows: string[][] = [];
      index += 2;
      while (
        index < lines.length &&
        lines[index]!.trim().length > 0 &&
        lines[index]!.includes('|') &&
        !isTableSeparator(lines[index]!)
      ) {
        rows.push(splitTableRow(lines[index]!));
        index += 1;
      }
      const tableKey = nextKey('table');
      blocks.push(
        <div className="ag-health-table-wrap" key={tableKey}>
          <table className="ag-health-table">
            <thead>
              <tr>
                {header.map((cell, cellIndex) => (
                  <th
                    key={`${tableKey}-h-${cellIndex}`}
                    style={alignments[cellIndex] ? { textAlign: alignments[cellIndex] } : undefined}
                  >
                    {renderInline(cell, `${tableKey}-h-${cellIndex}`)}
                  </th>
                ))}
              </tr>
            </thead>
            {rows.length > 0 ? (
              <tbody>
                {rows.map((row, rowIndex) => (
                  <tr key={`${tableKey}-r-${rowIndex}`}>
                    {row.map((cell, cellIndex) => (
                      <td
                        key={`${tableKey}-r-${rowIndex}-c-${cellIndex}`}
                        style={
                          alignments[cellIndex]
                            ? { textAlign: alignments[cellIndex] }
                            : undefined
                        }
                      >
                        {renderInline(cell, `${tableKey}-r-${rowIndex}-c-${cellIndex}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ) : null}
          </table>
        </div>,
      );
      continue;
    }

    const unordered = /^\s{0,3}[-*+]\s+(.+)$/.exec(line);
    const ordered = /^\s{0,3}\d+[.)]\s+(.+)$/.exec(line);
    if (unordered || ordered) {
      flushParagraph();
      const listKey = nextKey(ordered ? 'ordered-list' : 'list');
      const items: string[] = [];
      const itemPattern = ordered
        ? /^\s{0,3}\d+[.)]\s+(.+)$/
        : /^\s{0,3}[-*+]\s+(.+)$/;
      while (index < lines.length) {
        const item = itemPattern.exec(lines[index]!);
        if (!item) break;
        items.push(item[1] ?? '');
        index += 1;
      }
      const listItems = items.map((item, itemIndex) => (
        <li key={`${listKey}-${itemIndex}`}>{renderInline(item, `${listKey}-${itemIndex}`)}</li>
      ));
      blocks.push(
        ordered ? (
          <ol className="ag-health-list" key={listKey}>
            {listItems}
          </ol>
        ) : (
          <ul className="ag-health-list" key={listKey}>
            {listItems}
          </ul>
        ),
      );
      continue;
    }

    if (trimmed.length === 0) {
      flushParagraph();
      index += 1;
      continue;
    }

    paragraph.push(trimmed);
    index += 1;
  }

  flushParagraph();
  return <>{blocks}</>;
}
