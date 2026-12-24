/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          strong: 'hsl(var(--primary-strong))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        card: 'hsl(var(--card))',
        success: 'hsl(var(--success))',
        warning: 'hsl(var(--warning))',
        info: 'hsl(var(--info))',
      },
      borderRadius: {
        lg: '14px',
        md: '10px',
        sm: '8px',
      },
      fontSize: {
        sm: ['13px', '18px'],
        base: ['14px', '20px'],
        lg: ['15px', '20px'],
        xl: ['17px', '22px'],
        '2xl': ['20px', '25px'],
        '3xl': ['24px', '29px'],
      },
      fontFamily: {
        'sans': ['Montserrat_500Medium'],
        'sans-medium': ['Montserrat_600SemiBold'],
        'sans-semibold': ['Montserrat_600SemiBold'],
        'sans-bold': ['Montserrat_700Bold'],
        'mono': ['Montserrat_500Medium'],
        'mono-medium': ['Montserrat_600SemiBold'],
        'mono-semibold': ['Montserrat_700Bold'],
        'mono-bold': ['Montserrat_700Bold'],
        'display': ['SpaceGrotesk_700Bold'],
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
