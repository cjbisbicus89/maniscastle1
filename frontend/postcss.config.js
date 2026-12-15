module.exports = {
  plugins: {
    // base fijo: evita que Tailwind v4 resuelva 'tailwindcss' desde el cwd (c:\ERP)
    '@tailwindcss/postcss': { base: __dirname }
  }
};
