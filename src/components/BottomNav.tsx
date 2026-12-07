import React from 'react';
import {
  CalendarCheck2,
  LayoutGrid,
  ListPlus,
  Settings,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {ActiveTab} from '../types';

interface BottomNavProps {
  activeTab: ActiveTab;
  gamificationEnabled: boolean;
  performanceMode?: boolean;
  onChange: (tab: ActiveTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = React.memo(({
  activeTab,
  gamificationEnabled,
  performanceMode = false,
  onChange,
}) => {
  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: React.FC<{className?: string; style?: React.CSSProperties; strokeWidth?: number}>;
  }> = [
    {id: 'plan', label: 'برنامه‌ریزی', icon: ListPlus},
    {id: 'today', label: 'امروز', icon: CalendarCheck2},
    ...(gamificationEnabled
      ? [{id: 'growth' as ActiveTab, label: 'رشد و پاداش', icon: Trophy}]
      : []),
    {
      id: 'progress',
      label: 'رشد',
      icon: TrendingUp,
    },
    {id: 'hub', label: 'مدیریت', icon: LayoutGrid},
    {id: 'settings', label: 'تنظیمات', icon: Settings},
  ];

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 px-3 pb-3 pb-safe pointer-events-none hide-on-keyboard transition-[opacity,transform] duration-150">
      <nav
        aria-label="ناوبری اصلی"
        data-tour="bottom-nav"
        className="pointer-events-auto max-w-lg mx-auto app-card-glass border border-[var(--border-strong)] rounded-2xl p-1.5"
      >
        <div className={`grid gap-1 ${navItems.length === 6 ? 'grid-cols-6' : 'grid-cols-5'}`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                aria-label={item.label}
                title={item.label}
                aria-current={isActive ? 'page' : undefined}
                className="relative flex items-center justify-center min-h-[48px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-xl transition-transform duration-100 active:scale-[0.94]"
              >
                {isActive && (
                  <span
                    className="absolute inset-0 rounded-xl"
                    style={{
                      background: 'var(--accent-grad)',
                      boxShadow:
                        '0 4px 12px -4px var(--accent-glow), inset 0 1px 0 0 rgba(255,255,255,0.28)',
                    }}
                  />
                )}
                <div
                  className="relative z-10 flex items-center justify-center transition-transform duration-100"
                  style={{transform: isActive ? 'scale(1.07)' : 'scale(1)'}}
                >
                  <Icon
                    className="h-[21px] w-[21px]"
                    strokeWidth={isActive ? 2.35 : 1.9}
                    style={{
                      color: isActive ? 'var(--accent-contrast)' : 'var(--text-muted)',
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
});

BottomNav.displayName = 'BottomNav';
