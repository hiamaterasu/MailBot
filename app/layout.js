import "./globals.css";
import Nav from "./components/Nav";

export const metadata = {
  title: "MailBot — Automated Email Bot",
  description: "Timezone-aware automated email bot with follow-ups over SMTP",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <div className="layout">
          <Nav />
          <div className="main">{children}</div>
        </div>
      </body>
    </html>
  );
}
