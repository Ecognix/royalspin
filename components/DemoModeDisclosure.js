export function DemoModeDisclosure() {
  return (
    <div className="demo-mode-disclosure" role="note">
      <span className="demo-mode-disclosure-icon" aria-hidden="true">i</span>
      <span>
        <strong>Demo only:</strong> coins are simulated and have no cash value. Outcomes may be adjusted by game settings for testing.
      </span>
    </div>
  )
}
