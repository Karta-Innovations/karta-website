/** Sets a text so that compounds such as "take-off" and "MAVLink-enabled" are never split at the hyphen. */
export function Unbroken({ children }: { children: string }) {
  // Splitting on a group keeps it: every second part is a compound.
  return children
    .split(/(\w+(?:-\w+)+)/)
    .map((part, index) => (index % 2 ? <span key={index} className="unbroken">{part}</span> : part));
}
