import { Link, useLocation } from "react-router-dom";
import { Keyboard, Trophy } from "lucide-react";
import { useTranslation } from "react-i18next";

const LANGS = ["en", "zh-CN", "zh-HK"] as const;
type Lang = (typeof LANGS)[number];

const LANG_LABELS: Record<Lang, string> = {
  "zh-CN": "简",
  "zh-HK": "繁",
  en: "EN",
};

const LANG_TOOLTIPS: Record<Lang, string> = {
  "zh-CN": "简体中文",
  "zh-HK": "繁體中文",
  en: "English",
};

function Tooltip({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative group/tip ${className}`}>
      {children}
      <span className="pointer-events-none absolute top-full left-1/2 -translate-x-1/2 mt-2 px-2 py-1 rounded bg-popover text-popover-foreground text-xs whitespace-nowrap shadow-md opacity-0 group-hover/tip:opacity-100 transition-opacity duration-150 z-50">
        {label}
      </span>
    </div>
  );
}

const Navigation = () => {
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const currentLang = (LANGS.includes(i18n.language as Lang) ? i18n.language : "en") as Lang;

  const navItems = [
    { path: "/", label: t("nav.typing"), icon: Keyboard },
    { path: "/ranking", label: t("nav.leaderboard"), icon: Trophy },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
      <div className="max-w-6xl mx-auto flex h-16 items-center justify-between px-3 sm:px-6">
        <Link to="/" className="flex items-center">
          <span className="tf-logo">
            <span className="tf-logo__prompt">❯</span>
            <span>Typing</span>
            <span className="tf-logo__dash max-sm:hidden">-</span>
            <span>Fun</span>
            <span className="tf-logo__caret max-sm:!hidden" aria-hidden="true" />
          </span>
        </Link>

        <div className="flex items-center gap-1">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <Tooltip key={item.path} label={item.label}>
                <Link
                  to={item.path}
                  aria-label={item.label}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-2.5 sm:px-3 sm:py-1.5 text-sm rounded-md transition-colors ${
                    isActive
                      ? "text-foreground bg-secondary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="max-sm:hidden">{item.label}</span>
                </Link>
              </Tooltip>
            );
          })}

          <div className="ml-1 flex items-stretch sm:ml-2 rounded-md border border-border overflow-hidden">
            {LANGS.map((lang) => {
              const isActive = currentLang === lang;
              return (
                <Tooltip key={lang} label={LANG_TOOLTIPS[lang]} className="flex">
                  <button
                    onClick={() => i18n.changeLanguage(lang)}
                    className={`px-1.5 py-1 text-xs sm:px-2 font-medium transition-colors cursor-pointer ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent/10"
                    }`}
                  >
                    {LANG_LABELS[lang]}
                  </button>
                </Tooltip>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;
