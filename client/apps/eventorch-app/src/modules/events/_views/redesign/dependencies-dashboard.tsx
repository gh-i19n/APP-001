'use client';

import { Icon } from '@eventorch/ui/lib/icons/icon';
import { DesignShell } from './design-shell';
import type { EventorchData } from './design-types';
import { streamClass } from './design-utils';

function DependencyCanvas({ data }: { readonly data: EventorchData }) {
  if (data.dependencyNodes.length === 0 || data.dependencyEdges.length === 0) {
    return (
      <div className="p-4 rounded-lg bg-eo-card border border-rule">
        <h3 className="font-serif text-[16px] font-medium text-ink m-0 mb-2">No dependency graph available</h3>
        <p className="text-ink-4 text-[12.5px] leading-[1.45] m-0">
          The current server snapshot does not contain dependency edges to draw.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-eo-card border border-rule rounded-lg min-h-[640px] overflow-hidden relative">
      <svg className="absolute inset-0" preserveAspectRatio="xMidYMid meet" viewBox="0 0 1000 640">
        <defs>
          <marker
            id="eo-arrow-muted"
            markerHeight="6"
            markerWidth="6"
            orient="auto-start-reverse"
            refX="9"
            refY="5"
            viewBox="0 0 10 10"
          >
            <path d="M0 0 L10 5 L0 10 z" fill="var(--ink-5)" opacity="0.55" />
          </marker>
          <marker
            id="eo-arrow-accent"
            markerHeight="7"
            markerWidth="7"
            orient="auto-start-reverse"
            refX="9"
            refY="5"
            viewBox="0 0 10 10"
          >
            <path d="M0 0 L10 5 L0 10 z" fill="var(--accent)" />
          </marker>
        </defs>
        <circle className="fill-none stroke-rule-2 stroke-[1]" cx="500" cy="320" r="195" />
        <circle className="fill-none stroke-rule-2 stroke-[1]" cx="500" cy="320" r="335" />
        {data.dependencyEdges.map((edge) => (
          <path
            className={`fill-none stroke-[1] ${edge.highlighted ? 'stroke-accent stroke-[1.4]' : 'stroke-rule-2 opacity-82'}`}
            style={edge.highlighted ? { markerEnd: 'url(#eo-arrow-accent)' } : { markerEnd: 'url(#eo-arrow-muted)' }}
            d={edge.path}
            key={`${edge.from}-${edge.to}`}
          />
        ))}
      </svg>

      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 grid place-items-center w-[156px] h-[156px] rounded-full bg-inverse-surface text-inverse-ink text-center">
        <div>
          <div className="font-mono text-[10px] tracking-[0.16em] text-accent-2">EVENT BRIEF</div>
          <div className="font-serif text-[28px] italic leading-[0.95] mt-1.5">Brief</div>
          <div className="text-inverse-muted text-[11px] mt-2">{data.event.code}</div>
        </div>
      </div>

      {data.dependencyNodes.map((node) => {
        const workstream = node.lane
          ? data.workstreams.find((item) => item.id === node.lane)
          : undefined;

        return (
          <div
            className="absolute bg-eo-card border border-rule rounded-lg shadow-sh-1 min-w-[136px] p-2.5 px-3"
            style={{
              left: node.position.left,
              top: node.position.top,
              transform: 'translate(-50%, -50%)',
            }}
            key={node.code}
          >
            <div className="text-ink-5 font-mono text-[11px] tracking-[0.08em]">{node.code}</div>
            <div className="text-[12.5px] font-semibold leading-[1.25] text-ink">{node.name}</div>
            {workstream ? (
              <div className="flex items-center gap-1.5 text-ink-4 text-[10.5px] mt-[7px]">
                <span className={`inline-block flex-shrink-0 w-2 h-2 rounded-full ${streamClass(workstream.tone)}`} />
                <span>{workstream.name}</span>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function DependencyInspector({ data }: { readonly data: EventorchData }) {
  return (
    <aside className="bg-eo-card border border-rule rounded-lg p-5 sticky top-[130px] self-start">
      <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-1.5">Dependency summary</div>
      <h2 className="font-serif text-[28px] font-medium tracking-[-0.01em] text-ink m-0">Server graph</h2>
      <p className="font-serif text-[16.5px] leading-[1.65] text-ink-3 mb-[22px] max-w-[640px]">
        {data.dependencyEdges.length} dependency relationships are present in
        the current planning snapshot.
      </p>
      <div className="grid grid-cols-2 gap-3 mt-3.5">
        <div className="bg-paper border border-rule rounded-md p-2.5">
          <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">Nodes</div>
          <div className="font-serif text-[20px] text-ink">{data.dependencyNodes.length}</div>
        </div>
        <div className="bg-paper border border-rule rounded-md p-2.5">
          <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase">Edges</div>
          <div className="font-serif text-[20px] text-ink">{data.dependencyEdges.length}</div>
        </div>
      </div>
      <div className="mt-6">
        <h4 className="font-serif text-[18px] font-medium text-ink m-0 mb-2.5">Relationships</h4>
        <div className="grid gap-2.5">
          {data.dependencyEdges.slice(0, 6).map((edge) => (
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-3 items-center text-[13px] bg-eo-card border border-rule rounded-md p-3 px-3.5" key={`${edge.from}-${edge.to}`}>
              <span>{edge.from}</span>
              <span className="text-ink-5 font-mono text-[11px] tracking-[0.08em]">-&gt;</span>
              <span>{edge.to}</span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}

export function EventorchDependenciesDashboard() {
  return (
    <DesignShell active="deps" useRail={false}>
      {(data) => (
        <div className="animate-[eo-fade-in_180ms_ease-out]">
          <div className="px-10 pb-6 pt-8 border-b border-rule">
            <div className="flex justify-between items-end gap-4">
              <div>
                <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-2">05 - Service relationships</div>
                <h1 className="font-serif text-[32px] font-normal tracking-[-0.015em] text-ink mb-1.5 m-0">Dependencies</h1>
                <p className="text-ink-4 text-[13.5px] max-w-[680px]">
                  A visual map of dependency edges from the server planning snapshot.
                </p>
              </div>
              <div className="flex gap-2">
                <button className="inline-flex items-center justify-center gap-2 h-[26px] px-2.5 rounded-[5px] text-[11px] font-medium bg-eo-card border border-rule-2 text-ink hover:bg-paper-2 hover:border-ink-5 transition-[background,border-color,transform] duration-160" type="button">
                  <Icon name="Diagram" size={12} />
                  Graph
                </button>
              </div>
            </div>
          </div>
          <div className="px-10 pb-14 pt-6 grid grid-cols-[minmax(0,1fr)_340px] gap-6">
            <DependencyCanvas data={data} />
            <DependencyInspector data={data} />
          </div>
        </div>
      )}
    </DesignShell>
  );
}
