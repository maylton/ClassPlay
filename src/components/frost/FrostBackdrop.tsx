/** Fixed layer of soft colour glows that every frosted-glass panel blurs (see .frost-backdrop in glass.css). */
export function FrostBackdrop() {
  return (
    <div className="frost-backdrop" aria-hidden="true">
      <span /><span /><span /><span /><span />
    </div>
  );
}
