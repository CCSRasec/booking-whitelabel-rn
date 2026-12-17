const token = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        primary: token('primary'),
        'on-primary': token('on-primary'),
        background: token('background'),
        surface: token('surface'),
        text: token('text'),
        muted: token('muted'),
        danger: token('danger'),
        success: token('success'),
      },
    },
  },
  plugins: [],
};
