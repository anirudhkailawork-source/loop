const TONES = ['#ff6b8f', '#ffb199', '#ffd36e', '#9be3c3', '#9cc8ff', '#c9b1ff'];
const toneOf = (name: string) => TONES[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % TONES.length];
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase())
    .join('') || '?';

/** A person, drawn as their initials. The same name always gets the same colour. */
export function Face({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <span className="face" aria-hidden style={{ width: size, height: size, fontSize: size * 0.4, background: toneOf(name) }}>
      {initials(name)}
    </span>
  );
}
