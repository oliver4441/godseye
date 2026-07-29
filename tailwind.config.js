/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./*.html",
    "./*.js",
    "./components/*.js",
    "./assets/*.js",
    "!./node_modules/**",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
  // Disable preflight (base reset) to avoid conflicts with existing custom CSS
  corePlugins: {
    preflight: false,
  },
}
