const icon = (d: string) =>
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
  d +
  '</svg>'
export const arrow = icon('<path d="M9 6l6 6-6 6"/>')
export const inf = icon(
  '<path d="M12 12C9 8 7.5 7 5.5 7a5 5 0 0 0 0 10C10 17 14 7 18.5 7a5 5 0 0 1 0 10C16.5 17 15 16 12 12Z"/>',
)
export const icons = [
  icon('<path d="M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2q3 0 5-3m4-6q2-3 5-3h2m-3-3 3 3-3 3"/>'),
  icon('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M6 12a6 6 0 0 1 6-6"/>'),
  icon(
    '<path d="M9 17V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="17" rx="3" ry="2.5"/><ellipse cx="18" cy="15" rx="3" ry="2.5"/>',
  ),
]
export const star =
  '<svg viewBox="0 0 40 40" width="40" height="40"><path fill="#ffebd4" d="M20 0Q22 18 37 20Q22 22 20 40Q18 22 3 20Q18 18 20 0"/></svg>'

export const calendar = icon(
  '<rect x="2.5" y="4.5" width="19" height="17" rx="3"/><path d="M7 2v5m10-5v5M3 9h18M12 11.5q.5 3.1 3.7 3.6-3.2.5-3.7 3.7-.5-3.2-3.7-3.7 3.2-.5 3.7-3.6Z"/>',
)

// Only static SVG artwork defined above.
export function Art({ svg }: { svg: string }) {
  return <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
}
export function RecordArt() {
  return (
    <div className="art">
      <div className="disc" />
      <div className="ring" />
      <Art svg={star + star} />
    </div>
  )
}
