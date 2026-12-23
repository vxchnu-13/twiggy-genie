import "./globals.css";

export const metadata = { title: "Twiggy Genie" };
export const viewport = { width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Figtree:wght@400;600;700&display=swap" />
      </head>
      <body>
        <div className="blobs" aria-hidden="true"><i /><i /><i /></div>
        {children}
      </body>
    </html>
  );
}
