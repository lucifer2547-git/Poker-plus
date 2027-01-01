/** @type {import('tailwindcss').Config} */
// 浅色主题：白底，浅灰分块，红色只给主操作和选中态。
// gray 数字越小字越深（沿用原来深色主题的写法：200 主文字，400 到 600 次要文字，700 描边，800 浅灰块，900 白底）。
const red = '#e6173a'; // 白字压在上面对比度 4.6，再亮就看不清
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Bebas Neue"', '"PingFang SC"', '"Microsoft YaHei"', 'sans-serif'],
        sans: ['-apple-system', 'BlinkMacSystemFont', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', '"Noto Sans CJK SC"', 'sans-serif'],
      },
      colors: {
        ink: '#222226', brand: red, tag: '#13386c',
        gray: { 200: '#333338', 300: '#4c4c52', 400: '#5f5f67', 500: '#66666e', 600: '#66666e', 700: '#e6e6ea', 800: '#f5f5f7', 900: '#ffffff' },
        felt: { 700: '#ffffff', 500: '#f5f5f7', 400: '#ededf0', 300: '#e6e6ea', muted: '#66666e' },
        blue: { 300: red, 400: red, 500: red, 600: red, 900: '#ffecef' },
        orange: { 400: '#b45309', 900: '#ffb74d' }, yellow: { 500: '#a16207' }, amber: { 400: '#a16207' },
        emerald: { 900: '#34d399', 300: '#0e8a50', 400: '#0e8a50', 600: '#0e8a50' }, green: { 400: '#0e8a50' }, red: { 400: '#cf2340', 500: red, 600: red },
        rose: { 400: '#cf2340', 900: '#fb7185' },
      },
    },
  },
  plugins: [],
}
