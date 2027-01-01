const { fontFamily } = require("tailwindcss/defaultTheme")

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "1rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "Segoe UI", "system-ui", "-apple-system", "sans-serif"],
      },
      aspectRatio: {
        poster: "2 / 3",
        "poster-wide": "16 / 9",
      },
      colors: {
        /* Alfred Edition tokens (Nightfall + Alfred gold/black) as Tailwind colors */
        nf: {
          bg: "var(--nf-bg)",
          surface: "var(--nf-surface)",
          2: "var(--nf-surface-2)",
          3: "var(--nf-surface-3)",
          line: "var(--nf-line)",
          "line-strong": "var(--nf-line-strong)",
          text: "var(--nf-text)",
          muted: "var(--nf-text-2)",
          faint: "var(--nf-text-3)",
          gold: "var(--nf-gold)",
          "gold-strong": "var(--nf-gold-strong)",
          "gold-deep": "var(--nf-gold-deep)",
          "gold-ink": "var(--nf-gold-ink)",
          "gold-soft": "var(--nf-gold-soft)",
          "gold-line": "var(--nf-gold-line)",
          cyan: "var(--nf-cyan)",
          "cyan-soft": "var(--nf-cyan-soft)",
          danger: "var(--nf-danger)",
          success: "var(--nf-success)",
        },
        /* Brand gold scale — Alfred signature #D4AF37 (CommonTheme.kt primary).
           DEFAULT is the exact Alfred gold; steps tint toward Alfred
           secondary #F3D27A (light) and outline #8C7228 (dark). */
        gold: {
          50: "#FBF6E3",
          100: "#F5E3AA",
          200: "#F3D27A",
          300: "#EAC85C",
          400: "#DDB93E",
          500: "#D4AF37",
          600: "#B8952B",
          700: "#8C7228",
          800: "#6E571E",
          900: "#4A3A14",
          950: "#221C0A",
          DEFAULT: "#D4AF37",
          ink: "#000000",
        },
        /* Kept for older class names; points at the token cyan. */
        "nf-cyan": "var(--nf-cyan)",
        "nf-surface": "var(--nf-surface)",
        border: "var(--nf-line)",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      fontSize: {
        display: [
          "var(--nf-text-display)",
          { lineHeight: "var(--nf-text-display-lh)", letterSpacing: "var(--nf-text-display-ls)", fontWeight: "800" },
        ],
        hero: [
          "var(--nf-text-hero)",
          { lineHeight: "0.98", letterSpacing: "-0.035em", fontWeight: "800" },
        ],
        page: [
          "var(--nf-text-page)",
          { lineHeight: "1.05", letterSpacing: "-0.028em", fontWeight: "800" },
        ],
        title: [
          "var(--nf-text-title)",
          { lineHeight: "var(--nf-text-title-lh)", letterSpacing: "var(--nf-text-title-ls)", fontWeight: "700" },
        ],
        body: [
          "var(--nf-text-body)",
          { lineHeight: "var(--nf-text-body-lh)" },
        ],
        caption: [
          "var(--nf-text-caption)",
          { lineHeight: "var(--nf-text-caption-lh)" },
        ],
        overline: [
          "var(--nf-text-overline)",
          { lineHeight: "1", letterSpacing: "0.22em", fontWeight: "800" },
        ],
      },
      borderRadius: {
        lg: "var(--nf-r-card)",
        md: "calc(var(--nf-r-card) - 6px)",
        sm: "calc(var(--nf-r-card) - 10px)",
        card: "var(--nf-r-card)",
        sheet: "var(--nf-r-sheet)",
        media: "var(--nf-r-media)",
      },
      boxShadow: {
        card: "var(--nf-shadow-card)",
        lift: "var(--nf-shadow-lift)",
        sheet: "var(--nf-shadow-sheet)",
        gold: "var(--nf-shadow-gold)",
        cyan: "var(--nf-shadow-cyan)",
      },
      transitionTimingFunction: {
        standard: "var(--nf-ease-standard)",
        emphasized: "var(--nf-ease-emphasized)",
        exit: "var(--nf-ease-exit)",
      },
      transitionDuration: {
        fast: "140ms",
        base: "220ms",
        slow: "420ms",
      },
      maxWidth: {
        content: "var(--nf-content-max)",
      },
      width: {
        sidebar: "var(--nf-sidebar-w)",
        rail: "var(--nf-rail-w)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "nf-fade-up": {
          from: { opacity: "0", transform: "translateY(14px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "nf-fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "nf-scale-in": {
          from: { opacity: "0", transform: "scale(0.97) translateY(8px)" },
          to: { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        "nf-shimmer": {
          "100%": { transform: "translateX(100%)" },
        },
        "nf-ken-burns": {
          from: { transform: "scale(1.02)" },
          to: { transform: "scale(1.08)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "nf-fade-up": "nf-fade-up 0.5s var(--nf-ease-emphasized) both",
        "nf-fade-in": "nf-fade-in 0.4s ease both",
        "nf-scale-in": "nf-scale-in 0.35s var(--nf-ease-emphasized) both",
        "nf-ken-burns": "nf-ken-burns 12s var(--nf-ease-standard) both",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}
