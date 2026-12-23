/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        night: "#11132b",
        parchment: "#f8e9be",
        pixelGold: "#f7c85b",
        pixelMint: "#91e5bd",
      },
      boxShadow: {
        pixel: "4px 4px 0 #11132b",
      },
      fontFamily: {
        pixel: ["Courier New", "monospace"],
      },
    },
  },
  plugins: [],
};
