import "./globals.css";

export const metadata = {
  title: "LexiRealm | Pixel Fantasy",
  description: "ห้องพักนักผจญภัย LexiRealm",
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
