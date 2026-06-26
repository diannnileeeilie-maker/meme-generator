"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { db } from "@/lib/db";
import AuthGate from "./AuthGate";

export default function NavBar() {
  const { user } = db.useAuth();
  const pathname = usePathname();
  const [showAuth, setShowAuth] = useState(false);

  return (
    <nav className="navbar glass">
      <Link href="/" className="navBrand">
        <span className="brandMark" aria-hidden="true" />
        <span className="navBrandText">Meme Studio</span>
      </Link>

      <div className="navLinks">
        <Link
          href="/"
          className={`navLink${pathname === "/" ? " active" : ""}`}
        >
          Create
        </Link>
        <Link
          href="/gallery"
          className={`navLink${pathname === "/gallery" ? " active" : ""}`}
        >
          Gallery
        </Link>
      </div>

      <div className="navAuth">
        {user ? (
          <>
            <span className="navUser">{user.email}</span>
            <button
              className="btn btnTool"
              type="button"
              onClick={() => db.auth.signOut()}
            >
              Sign out
            </button>
          </>
        ) : (
          <button
            className="btn btnPrimary"
            type="button"
            onClick={() => setShowAuth(true)}
          >
            Sign in
          </button>
        )}
      </div>

      {showAuth ? <AuthGate onClose={() => setShowAuth(false)} /> : null}
    </nav>
  );
}
