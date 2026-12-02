import Link from "next/link";
import { AuthStatus } from "./AuthStatus";
import { AppIcon } from "./AppIcon";
import { FxBrand } from "./frost/FxBrand";
import { SettingsPanel } from "./settings/SettingsPanel";

export function AppHeader() {
  return (
    <header className="app-header">
      <FxBrand href="/dashboard" label="ClassPlay dashboard" />
      <nav className="header-nav" aria-label="Main navigation">
        <Link href="/dashboard">Library</Link>
        <Link href="/classes">Classes</Link>
        <Link href="/community">Community</Link>
        <Link href="/join">Live join</Link>
        <SettingsPanel />
        <AuthStatus />
        <Link className="fx-btn fx-btn-primary fx-btn-sm" href="/create"><AppIcon name="plus-lg" /> Create activity</Link>
      </nav>
    </header>
  );
}
