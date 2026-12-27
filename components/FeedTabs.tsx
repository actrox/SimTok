"use client";

import { SIM_CATEGORIES, type SimCategory } from "@/lib/types/card";

export type FeedTab = SimCategory | "all";

const TABS: { id: FeedTab; label: string }[] = [
  { id: "all", label: "全部" },
  ...SIM_CATEGORIES.map((category) => ({
    id: category.id,
    label: category.shortLabel,
  })),
];

export interface FeedTabsProps {
  active: FeedTab;
  onChange: (tab: FeedTab) => void;
}

export function FeedTabs({ active, onChange }: FeedTabsProps) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const offset = event.key === "ArrowRight" ? 1 : -1;
    const next = TABS[(index + offset + TABS.length) % TABS.length];
    onChange(next.id);
    document.getElementById("feed-tab-" + next.id)?.focus();
  };

  return (
    <nav className="feed-tabs" role="tablist" aria-label="卡片分类">
      {TABS.map((tab, index) => (
        <button
          key={tab.id}
          id={"feed-tab-" + tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          aria-controls="feed-panel"
          className={"feed-tab" + (active === tab.id ? " is-active" : "")}
          onClick={() => onChange(tab.id)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          tabIndex={active === tab.id ? 0 : -1}
          data-testid={"feed-tab-" + tab.id}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
