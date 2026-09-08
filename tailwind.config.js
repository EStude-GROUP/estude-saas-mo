/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.tsx", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef7ff",
          100: "#d9ecff",
          200: "#bcddff",
          300: "#8ec8ff",
          400: "#59a8ff",
          500: "#3488fb",
          600: "#2269ef",
          700: "#1a53dc",
          800: "#1c45b2",
          900: "#1d3d8c",
        },
        ink: "#12233f",
        canvas: "#f4f8fc",
        muted: "#64748b",
        subtle: "#94a3b8",
        line: "#e2e8f0",
      },
    },
  },
  plugins: [],
};
