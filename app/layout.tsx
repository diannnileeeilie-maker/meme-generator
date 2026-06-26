import type { Metadata } from "next";
import "./globals.css";
import NavBar from "@/components/NavBar";

export const metadata: Metadata = {
  title: "Meme Studio",
  description: "Create, post, and upvote memes.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="app">
          <NavBar />
          <div className="appBody">{children}</div>
        </div>
      </body>
    </html>
  );
}
