/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.tsx", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: Object.fromEntries(
          [50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((shade) => [
            shade,
            `rgb(var(--color-brand-${shade}) / <alpha-value>)`,
          ]),
        ),
        ink: "#12233f",
        canvas: "rgb(var(--color-canvas) / <alpha-value>)",
        muted: "#64748b",
        subtle: "#94a3b8",
        line: "#e2e8f0",
      },
    },
  },
  plugins: [],
};
