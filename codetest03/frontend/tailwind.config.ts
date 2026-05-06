/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: { 50: "#eff6ff", 100: "#dbeafe", 500: "#3b82f6", 600: "#2563eb", 700: "#1d4ed8" },
        accent: { 50: "#fdf4ff", 100: "#fae8ff", 500: "#d946ef", 600: "#c026d3" },
        success: { 500: "#22c55e" },
        warning: { 500: "#f59e0b" },
        danger: { 500: "#ef4444" },
      },
    },
  },
  plugins: [],
};
