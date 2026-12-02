import '../app.css';

export const metadata = {
  title: { default:'Hoper English', template:'%s · Hoper English' },
  description:'Học tiếng Anh, tự tin cất tiếng cùng Hoper English.'
};

export const viewport = { themeColor:'#142d60' };

export default function RootLayout({ children }) {
  return <html lang="vi"><body>
    <a className="skip" href="#main">Đến nội dung</a>
    {children}
    <noscript>Hãy bật JavaScript để sử dụng các biểu mẫu và Hoper Hub.</noscript>
  </body></html>;
}
