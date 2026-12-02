import Link from "next/link";

export function FxBrand({ href = "/", label = "ClassPlay home" }: { href?: string; label?: string }) {
  return (
    <Link className="fx-brand" href={href} aria-label={label}>
      <span className="fx-brand-mark" aria-hidden="true">C</span>
      <span className="fx-brand-word">ClassPlay</span>
    </Link>
  );
}
