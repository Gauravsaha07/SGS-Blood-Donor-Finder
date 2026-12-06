/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        crimson: {
          50: "#fff1f2",
          100: "#ffe4e6",
          200: "#fecdd3",
          300: "#fda4af",
          400: "#fb7185",
          500: "#f43f5e",
          600: "#dc2626",
          700: "#b91c1c",
          800: "#991b1b",
          900: "#7f1d1d",
        },
        surface: {
          DEFAULT: "rgb(var(--bg-surface) / <alpha-value>)",
          muted: "rgb(var(--bg-muted) / <alpha-value>)",
          card: "rgb(var(--bg-card) / <alpha-value>)",
        },
        ink: {
          DEFAULT: "rgb(var(--text-primary) / <alpha-value>)",
          muted: "rgb(var(--text-muted) / <alpha-value>)",
        },
      },
      boxShadow: {
        soft: "0 10px 30px -10px rgba(15, 23, 42, 0.08)",
        glow: "0 12px 32px -8px rgba(220, 38, 38, 0.35)",
      },
    },
  },
  plugins: [],
};
