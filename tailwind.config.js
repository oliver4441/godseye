/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./*.html",
    "./*.js",
    "./components/*.js",
    "./assets/*.js",
    "!./node_modules/**",
  ],
  theme: {
    extend: {
      /* ── Surface Hierarchy (CSS var based for theme toggle) ── */
      colors: {
        surface: {
          deepest: 'var(--surface-deepest)',
          base: 'var(--surface-base)',
          elevated: 'var(--surface-elevated)',
          hover: 'var(--surface-hover)',
          inset: 'var(--surface-inset)',
          border: 'var(--surface-border)',
          'border-medium': 'var(--surface-border-medium)',
          'border-strong': 'var(--surface-border-strong)',
          'border-divider': 'var(--surface-border-divider)',
        },
        brand: {
          gold: '#D4A853',
          'gold-light': '#E2C06D',
          'gold-dark': '#B8913A',
          blue: '#3B82F6',
          'blue-deep': '#1D4ED8',
          'blue-subtle': 'rgba(59,130,246,0.10)',
        },
        status: {
          good: '#10B981',
          'good-bg': 'rgba(16,185,129,0.10)',
          'good-border': 'rgba(16,185,129,0.20)',
          warning: '#F59E0B',
          'warning-bg': 'rgba(245,158,11,0.10)',
          'warning-border': 'rgba(245,158,11,0.20)',
          critical: '#DC2626',
          'critical-bg': 'rgba(220,38,38,0.10)',
          'critical-border': 'rgba(220,38,38,0.20)',
          info: '#06B6D4',
          'info-bg': 'rgba(6,182,212,0.10)',
          'info-border': 'rgba(6,182,212,0.20)',
        },
        text: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          tertiary: 'var(--text-tertiary)',
          muted: 'var(--text-muted)',
          link: '#60A5FA',
        },
      },

      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },

      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '0.875rem', letterSpacing: '0.02em' }],
        'xs': ['0.6875rem', { lineHeight: '1rem' }],
        'sm': ['0.8125rem', { lineHeight: '1.25rem' }],
        'base': ['0.9375rem', { lineHeight: '1.5rem' }],
      },

      boxShadow: {
        'elevation-sm': '0 1px 2px var(--shadow-color, rgba(0,0,0,0.4))',
        'elevation-md': '0 4px 12px var(--shadow-color, rgba(0,0,0,0.5))',
        'elevation-lg': '0 8px 32px var(--shadow-color, rgba(0,0,0,0.6))',
        'glow-primary': '0 0 20px rgba(59,130,246,0.15)',
        'glow-gold': '0 0 20px rgba(212,168,83,0.12)',
        'glow-success': '0 0 16px rgba(16,185,129,0.12)',
        'glow-danger': '0 0 16px rgba(220,38,38,0.12)',
        'inset-glow': 'inset 0 1px 0 var(--border-subtle, rgba(255,255,255,0.03))',
      },

      /* ── Border Radius ─────────────────────────────── */
      borderRadius: {
        'xs': '4px',
        'sm': '6px',
        'md': '8px',
        'lg': '10px',
        'xl': '12px',
        '2xl': '16px',
        '3xl': '20px',
      },

      /* ── Transitions ──────────────────────────────── */
      transitionDuration: {
        'fast': '150ms',
        'DEFAULT': '250ms',
        'slow': '400ms',
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.19, 1, 0.22, 1)',
        'out-back': 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
      },

      /* ── Animations ──────────────────────────────── */
      animation: {
        'fade-in': 'fadeIn 0.35s ease-out both',
        'slide-up': 'slideUp 0.35s ease-out both',
        'slide-down': 'slideDown 0.3s ease-out both',
        'scale-in': 'scaleIn 0.25s ease-out both',
        'slide-right': 'slideRight 0.3s ease-out both',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        fadeIn: {
          'from': { opacity: '0' },
          'to': { opacity: '1' },
        },
        slideUp: {
          'from': { opacity: '0', transform: 'translateY(12px)' },
          'to': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          'from': { opacity: '0', transform: 'translateY(-12px)' },
          'to': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          'from': { opacity: '0', transform: 'scale(0.95)' },
          'to': { opacity: '1', transform: 'scale(1)' },
        },
        slideRight: {
          'from': { opacity: '0', transform: 'translateX(12px)' },
          'to': { opacity: '1', transform: 'translateX(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },

      /* ── Spacing Additions ─────────────────────────── */
      spacing: {
        '4.5': '1.125rem',
        '18': '4.5rem',
      },
    },
  },
  plugins: [],
  // Preflight disabled to avoid conflicts with existing custom CSS
  corePlugins: {
    preflight: false,
  },
}
