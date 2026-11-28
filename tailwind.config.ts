import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ivory: "#FFF9F5",
        blush: {
          DEFAULT: "#EAC7C3",
          soft: "#F5E3DF",
          deep: "#D9ACA6",
        },
        champagne: {
          DEFAULT: "#D9B68C",
          light: "#EBD5B8",
        },
        espresso: "#482B25",
        cocoa: "#392722",
      },
      fontFamily: {
        serif: ["'Playfair Display'", "Georgia", "serif"],
        sans: ["'DM Sans'", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 10px 30px -10px rgba(72, 43, 37, 0.08)",
        card: "0 6px 24px -6px rgba(72, 43, 37, 0.06)",
        luxe: "0 20px 50px -12px rgba(72, 43, 37, 0.14)",
      },
    },
  },
  plugins: [],
};
export default config;
