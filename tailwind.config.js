/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.tsx", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#EEF7FF",
          100: "#D9ECFF",
          200: "#BCDDFF",
          300: "#8EC8FF",
          400: "#59A8FF",
          500: "#3488FB",
          600: "#2269EF",
          700: "#1A53DC",
          800: "#1C45B2",
          900: "#1D3D8C",
        },
        ink: "#12233F",
        canvas: "#F4F8FC",
        muted: "#60708B",
      },
    },
  },
  plugins: [],
};
