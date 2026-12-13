import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0B0F0E",
        panel: "#131A17",
        line: "#1F2B26",
        lime: "#22C55E",
        mint: "#10B981"
      }
    }
  },
  plugins: []
};

export default config;
