import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "rgb(var(--ev-ink-rgb) / <alpha-value>)",
        panel: "rgb(var(--ev-panel-rgb) / <alpha-value>)",
        line: "rgb(var(--ev-line-rgb) / <alpha-value>)",
        lime: "#D4F936",
        mint: "#B8E600"
      }
    }
  },
  plugins: []
};

export default config;
