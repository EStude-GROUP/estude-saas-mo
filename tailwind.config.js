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
        line: "#e9eef5",
      },
      // Soft, low shadows. On Android NativeWind turns these into elevation,
      // which ignores opacity, so elevation stays very low (see below).
      boxShadow: {
        sm: "0 1px 2px rgba(15, 23, 42, 0.04)",
        DEFAULT: "0 2px 6px rgba(15, 23, 42, 0.05)",
        md: "0 4px 12px rgba(15, 23, 42, 0.06)",
        lg: "0 10px 30px rgba(15, 23, 42, 0.08)",
        xl: "0 16px 40px rgba(15, 23, 42, 0.10)",
      },
      elevation: { sm: 0, DEFAULT: 1, md: 2, lg: 3, xl: 4 },
    },
  },
  plugins: [],
};
