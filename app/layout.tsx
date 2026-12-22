import "./globals.css";

export const metadata = { title: "Twiggy Genie" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700&display=swap" />
      </head>
      <body>
        <header><h1>Twiggy Genie</h1></header>
        <main>{children}</main>
      </body>
    </html>
  );
}
